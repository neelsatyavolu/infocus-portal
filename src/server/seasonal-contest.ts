import { Prisma } from "@prisma/client";
import { afterResponse } from "@/src/lib/after-response";
import { prisma } from "@/src/lib/prisma";
import { phaseOf, type ContestSchedule } from "@/src/lib/seasonal-contest";
import type { SeasonGame } from "@/src/lib/seasonal-game";
import type { ContestResult } from "@/src/lib/thanksgiving-board";
import { notifyGroupOfExtensionDecision } from "@/src/server/extension-grant-notify";
import { loadSeasonBoard } from "@/src/server/seasonal-scores";
import { prizeStatusFor } from "@/src/server/thanksgiving-contest";
import { createPrizeGrant, finalCutTurnedIn, prizeRowFor } from "@/src/server/thanksgiving-prize-grant";

/**
 * A seasonal leaderboard contest (SeasonalContest), the same way as Thanksgiving's
 * (src/server/thanksgiving-contest.ts): after the close the winners are locked in once; at the
 * reveal each winner's package group in the prize cycle that hasn't turned in its Final Cut gets
 * a pre-approved extension. Settled lazily by every request that reads or writes the board, and
 * at the reveal by the Slack post's Inngest run.
 */
export type SeasonContestConfig<K extends string> = {
  game: SeasonGame<K>;
  schedule: ContestSchedule;
  /** The contest for this moment's year, or null when there is none. */
  contestFor: (now: Date) => ContestSchedule | null;
  /** The cycle whose package groups the prize goes to. */
  prizeCycle: () => Promise<number>;
  /** The grant's reason for a winner's own group. */
  prizeReason: string;
};

function key<K extends string>(config: SeasonContestConfig<K>) {
  return { season_year: { season: config.game.season, year: config.schedule.year } };
}

async function lockInWinners<K extends string>(config: SeasonContestConfig<K>) {
  const board = await loadSeasonBoard(config.game, config.schedule.closesAt);
  const winners = board.rows.filter((row) => row.rank === 1);
  try {
    await prisma.seasonalContest.create({
      data: {
        season: config.game.season,
        year: config.schedule.year,
        winnerUserIds: winners.map((winner) => winner.userId),
        winningTotal: winners[0]?.total ?? 0
      }
    });
  } catch (error) {
    // Another request locked it in first.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return;
    throw error;
  }
}

async function reveal<K extends string>(config: SeasonContestConfig<K>, winnerUserIds: readonly string[], now: Date) {
  const cycle = await config.prizeCycle();
  const rows = await Promise.all(winnerUserIds.map(async (winner) => ({ winner, row: await prizeRowFor(winner, cycle) })));
  // Two winners in one group share one grant.
  const groups = [
    ...new Map(
      rows.flatMap(({ winner, row }) => (row && !finalCutTurnedIn(row) ? [[row.id, { row, winner }] as const] : [])).reverse()
    ).values()
  ];
  const grantIds = await prisma.$transaction(async (tx) => {
    const claimed = await tx.seasonalContest.updateMany({
      where: { season: config.game.season, year: config.schedule.year, revealedAt: null },
      data: { revealedAt: now }
    });
    if (claimed.count === 0) return [];
    const ids: string[] = [];
    for (const { row, winner } of groups) {
      ids.push(await createPrizeGrant(tx, { winnerId: winner, row, reason: config.prizeReason, now, prizeDays: config.schedule.prizeDays }));
    }
    if (ids.length > 0) await tx.seasonalContest.update({ where: key(config), data: { grantIds: ids } });
    return ids;
  });
  for (const id of grantIds) {
    afterResponse("notifyGroupOfExtensionDecision", () => notifyGroupOfExtensionDecision(id));
  }
}

/** Locks in the winners after the close, then reveals them (and grants the prize) at the reveal. Safe on every request. */
export async function settleSeasonContest<K extends string>(config: SeasonContestConfig<K>, now = new Date()) {
  if (!config.contestFor(now)) return;
  const phase = phaseOf(config.schedule, now);
  if (phase === "open" || phase === "blind") return;
  const select = { winnerUserIds: true, revealedAt: true } as const;
  let contest = await prisma.seasonalContest.findUnique({ where: key(config), select });
  if (!contest) {
    await lockInWinners(config);
    contest = await prisma.seasonalContest.findUnique({ where: key(config), select });
  }
  if (phase === "revealed" && contest && !contest.revealedAt) await reveal(config, contest.winnerUserIds, now);
}

/** The revealed result, or null before the reveal or in a year with no contest. */
export async function loadSeasonContest<K extends string>(config: SeasonContestConfig<K>, now = new Date()): Promise<ContestResult | null> {
  if (!config.contestFor(now)) return null;
  const contest = await prisma.seasonalContest.findUnique({ where: key(config) });
  if (!contest?.revealedAt) return null;
  const cycle = await config.prizeCycle();
  const [users, grants, groups] = await Promise.all([
    prisma.user.findMany({ where: { id: { in: contest.winnerUserIds } }, select: { id: true, name: true, nickname: true } }),
    prisma.packageExtensionRequest.findMany({
      where: { id: { in: contest.grantIds } },
      select: { userId: true, progressRow: { select: { groupTopic: true, members: { select: { userId: true } } } } }
    }),
    prisma.packageProgressRow.findMany({
      where: { cycleNumber: cycle, members: { some: { userId: { in: contest.winnerUserIds } } } },
      select: { members: { select: { userId: true } } }
    })
  ]);
  const onGroup = new Set(groups.flatMap((group) => group.members.map((member) => member.userId)));
  return {
    winners: contest.winnerUserIds.map((userId) => {
      const user = users.find((entry) => entry.id === userId);
      return {
        userId,
        name: user?.nickname?.trim() || user?.name?.trim() || "Someone",
        prize: prizeStatusFor(userId, grants, onGroup.has(userId))
      };
    }),
    total: contest.winningTotal
  };
}
