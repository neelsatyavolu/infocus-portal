import { afterResponse } from "@/src/lib/after-response";
import { prisma } from "@/src/lib/prisma";
import { notifyGroupOfExtensionDecision } from "@/src/server/extension-grant-notify";
import { loadSeasonContest, type SeasonContestConfig } from "@/src/server/seasonal-contest";
import type { PrizeChooser, PrizeOption } from "@/src/server/thanksgiving-prize";
import { createPrizeGrant, finalCutTurnedIn, PRIZE_ROW_SELECT } from "@/src/server/thanksgiving-prize-grant";

/**
 * A seasonal winner whose own group had already turned in its Final Cut picks a group still
 * working to get the prize instead, as with Thanksgiving (src/server/thanksgiving-prize.ts).
 */

/** Groups in the prize cycle that haven't turned in their Final Cut, by topic. */
export async function loadSeasonPrizeOptions(cycle: number): Promise<PrizeOption[]> {
  const rows = await prisma.packageProgressRow.findMany({
    where: { cycleNumber: cycle, finalCut: false, finalCutMediaItemId: null, members: { some: {} } },
    select: { id: true, groupTopic: true, members: { select: { user: { select: { name: true, nickname: true } } } } }
  });
  return rows
    .map((row) => ({
      id: row.id,
      topic: row.groupTopic.trim() || "Untitled package",
      members: row.members.map(({ user }) => user.nickname?.trim() || user.name?.trim() || "Someone")
    }))
    .sort((a, b) => a.topic.localeCompare(b.topic));
}

/** Winners still to pick: just the viewer (if it's them), or all of them for an exec. */
export async function loadSeasonPrizeChoosers<K extends string>(
  config: SeasonContestConfig<K>,
  viewerId: string,
  admin: boolean,
  now = new Date()
): Promise<PrizeChooser[]> {
  const result = await loadSeasonContest(config, now);
  if (!result) return [];
  return result.winners
    .filter((winner) => winner.prize.kind === "choosing" && (admin || winner.userId === viewerId))
    .map(({ userId, name }) => ({ userId, name }));
}

/** Gives a winner's prize to the group they picked. Throws a message to show when it can't. */
export async function giveSeasonPrize<K extends string>(
  config: SeasonContestConfig<K>,
  input: { winnerId: string; rowId: string; byUserId: string; admin: boolean; reason: (winnerName: string) => string; now?: Date }
) {
  const { winnerId, rowId, byUserId, admin, now = new Date() } = input;
  if (!admin && byUserId !== winnerId) throw new Error("Only the winner can choose where their prize goes.");
  const winner = (await loadSeasonPrizeChoosers(config, winnerId, true, now)).find((chooser) => chooser.userId === winnerId);
  if (!winner) throw new Error("This prize has already been given.");
  const cycle = await config.prizeCycle();
  const where = { season_year: { season: config.game.season, year: config.schedule.year } };

  const grantId = await prisma.$transaction(async (tx) => {
    // One choice at a time, so a double click can't give the prize twice.
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`${config.game.season}:prize`}))::text`;
    const contest = await tx.seasonalContest.findUnique({ where, select: { grantIds: true } });
    const given = await tx.packageExtensionRequest.count({ where: { id: { in: contest?.grantIds ?? [] }, userId: winnerId } });
    if (!contest || given > 0) throw new Error("This prize has already been given.");
    const row = await tx.packageProgressRow.findFirst({
      where: { id: rowId, cycleNumber: cycle, members: { some: {} } },
      select: PRIZE_ROW_SELECT
    });
    if (!row || finalCutTurnedIn(row)) throw new Error(`Pick a Cycle ${cycle} group that hasn't turned in its Final Cut.`);
    const id = await createPrizeGrant(tx, { winnerId, row, reason: input.reason(winner.name), now, prizeDays: config.schedule.prizeDays });
    await tx.seasonalContest.update({ where, data: { grantIds: [...contest.grantIds, id] } });
    return id;
  });
  afterResponse("notifyGroupOfExtensionDecision", () => notifyGroupOfExtensionDecision(grantId));
  return { grantId };
}
