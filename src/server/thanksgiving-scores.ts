import type { Prisma } from "@prisma/client";
import { prisma } from "@/src/lib/prisma";
import {
  EMPTY_HARVEST,
  HARVEST_KINDS,
  harvestYear,
  KIND_POINTS,
  listDisqualified,
  rankBoard,
  type BoardEntry,
  type DisqualifiedEntry,
  type HarvestContest,
  type HarvestKind,
  type RankedEntry
} from "@/src/lib/thanksgiving-board";
import { inHarvestHour, HARVEST_HOUR_MULTIPLIER, type HarvestHour } from "@/src/lib/thanksgiving-harvest-hour";
import { getHolidayContests } from "@/src/server/holiday-contests";
import { harvestHour } from "@/src/server/thanksgiving-harvest-hour";
import {
  BOT_REASONS,
  CATCH_RULES,
  emptyRecent,
  flagReason,
  judgeCatches,
  RECENT_LOG_MS,
  REGULAR_TIMING_SAMPLES,
  type CatchInput,
  type CatchVerdict
} from "@/src/lib/thanksgiving-guard";

const DAY_MS = 24 * 60 * 60_000;
/** Leaves and pies a browser counted before the board existed, carried over once per person. */
export const CARRY_OVER_CAP = { leaves: 150, pies: 25 } as const;
const CLICK_KINDS = HARVEST_KINDS.filter((kind) => CATCH_RULES[kind].minAgeMs !== null);

type Tx = Prisma.TransactionClient;

/** One person's batches run one at a time, so the rate and click-speed checks see every catch. */
async function lockPlayer(tx: Tx, userId: string) {
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`thanksgiving:${userId}`}))::text`;
}

async function loadRecent(tx: Tx, userId: string, year: number, now: number) {
  const rows = await tx.thanksgivingCatch.findMany({
    where: { userId, year, source: "play", caughtAt: { gte: new Date(now - DAY_MS - 60 * 60_000) } },
    orderBy: { caughtAt: "asc" },
    select: { kind: true, caughtAt: true, reactionMs: true, accepted: true }
  });
  const recent = emptyRecent();
  for (const row of rows) {
    const kind = row.kind as HarvestKind;
    if (!recent.kindTimes[kind]) continue;
    const at = row.caughtAt.getTime();
    if (at >= now - RECENT_LOG_MS) recent.logged.push({ kind, at, reactionMs: row.reactionMs });
    if (!row.accepted) continue;
    recent.kindTimes[kind].push(at);
    if (CLICK_KINDS.includes(kind)) recent.clickTimes.push(at);
  }
  return recent;
}

function acceptedCounts(verdicts: readonly CatchVerdict[]) {
  return Object.fromEntries(
    HARVEST_KINDS.map((kind) => [kind, verdicts.filter((verdict) => verdict.accepted && verdict.kind === kind).length])
  ) as Record<HarvestKind, number>;
}

/** Harvest hour's extra points: each accepted catch made during it counts again (thanksgiving-harvest-hour.ts). */
export function harvestHourBonus(verdicts: readonly CatchVerdict[], hour: HarvestHour) {
  return verdicts
    .filter((verdict) => verdict.accepted && inHarvestHour(hour, verdict.caughtAt))
    .reduce((sum, verdict) => sum + KIND_POINTS[verdict.kind] * (HARVEST_HOUR_MULTIPLIER - 1), 0);
}

/** Flags the account when its rejections or click timing look like a script (thanksgiving-guard.ts). */
async function reviewPlayer(tx: Tx, userId: string, year: number) {
  const score = await tx.thanksgivingScore.findUnique({
    where: { userId_year: { userId, year } },
    select: { id: true, flaggedAt: true, reviewClearedAt: true }
  });
  if (!score || score.flaggedAt) return;
  const since = score.reviewClearedAt ?? new Date(0);
  const [botRejections, latest] = await Promise.all([
    tx.thanksgivingCatch.count({
      where: { userId, year, accepted: false, reason: { in: [...BOT_REASONS] }, receivedAt: { gt: since } }
    }),
    tx.thanksgivingCatch.findMany({
      where: { userId, year, accepted: true, source: "play", kind: { in: CLICK_KINDS }, receivedAt: { gt: since } },
      orderBy: { caughtAt: "desc" },
      take: REGULAR_TIMING_SAMPLES + 10,
      select: { kind: true, caughtAt: true, reactionMs: true }
    })
  ]);
  const oldestFirst = [...latest].reverse();
  const reason = flagReason({
    botRejections,
    clickTimes: oldestFirst.map((row) => row.caughtAt.getTime()),
    reactions: oldestFirst.flatMap((row) => (row.reactionMs === null ? [] : [row.reactionMs])),
    leafReactions: oldestFirst.flatMap((row) => (row.kind === "leaves" && row.reactionMs !== null ? [row.reactionMs] : []))
  });
  if (reason) {
    await tx.thanksgivingScore.update({ where: { id: score.id }, data: { flaggedAt: new Date(), flagReason: reason } });
  }
}

export type RecordedBatch = { accepted: number; rejected: number };

/**
 * Judges a browser's batch of catches (src/lib/thanksgiving-guard.ts), logs every one with its
 * verdict, adds the accepted ones to the person's totals, then checks whether to flag them.
 */
export async function recordCatches(
  userId: string,
  input: { catches: readonly CatchInput[]; sentAt: number; automation: boolean },
  now = new Date(),
  contest?: HarvestContest
): Promise<RecordedBatch> {
  if (input.catches.length === 0) return { accepted: 0, rejected: 0 };
  const hour = harvestHour(contest ?? (await getHolidayContests()).thanksgiving);
  const year = harvestYear(now);
  const nowMs = now.getTime();
  const offsetMs = Number.isFinite(input.sentAt) ? nowMs - input.sentAt : 0;

  return prisma.$transaction(async (tx) => {
    await lockPlayer(tx, userId);
    const recent = await loadRecent(tx, userId, year, nowMs);
    const verdicts = judgeCatches({ catches: input.catches, now: nowMs, offsetMs, recent, automation: input.automation });
    await tx.thanksgivingCatch.createMany({
      data: verdicts.map((verdict) => ({
        userId,
        year,
        kind: verdict.kind,
        caughtAt: verdict.caughtAt,
        receivedAt: now,
        reactionMs: verdict.reactionMs,
        accepted: verdict.accepted,
        reason: verdict.reason
      }))
    });
    const counts = acceptedCounts(verdicts);
    const bonus = harvestHourBonus(verdicts, hour);
    await tx.thanksgivingScore.upsert({
      where: { userId_year: { userId, year } },
      create: { userId, year, ...counts, bonus },
      update: {
        ...Object.fromEntries(HARVEST_KINDS.map((kind) => [kind, { increment: counts[kind] }])),
        bonus: { increment: bonus }
      }
    });
    await reviewPlayer(tx, userId, year);
    const accepted = verdicts.filter((verdict) => verdict.accepted).length;
    return { accepted, rejected: verdicts.length - accepted };
  });
}

/** Logs a batch from a page loaded before these checks (it sends bare counts): none of it counts. */
export async function rejectOutdatedBatch(userId: string, counts: Partial<Record<HarvestKind, number>>, now = new Date()) {
  const year = harvestYear(now);
  const data = HARVEST_KINDS.flatMap((kind) => {
    const count = Math.min(Math.max(Math.floor(Number(counts[kind]) || 0), 0), 1_000);
    return count > 0 ? [{ userId, year, kind, count, caughtAt: now, accepted: false, reason: "outdated-page" }] : [];
  });
  if (data.length > 0) await prisma.thanksgivingCatch.createMany({ data });
}

/**
 * Once per person: the leaves and pies a browser counted before the board existed, capped
 * (CARRY_OVER_CAP) because a browser's own count is easy to edit. Skipped for anyone whose
 * totals already came over (a carry-over or a baseline row).
 */
export async function carryOverHarvest(userId: string, counts: { leaves: number; pies: number }, now = new Date()) {
  const year = harvestYear(now);
  const capped = {
    leaves: Math.min(Math.max(Math.floor(counts.leaves) || 0, 0), CARRY_OVER_CAP.leaves),
    pies: Math.min(Math.max(Math.floor(counts.pies) || 0, 0), CARRY_OVER_CAP.pies)
  };
  if (capped.leaves + capped.pies === 0) return;
  await prisma.$transaction(async (tx) => {
    await lockPlayer(tx, userId);
    const already = await tx.thanksgivingCatch.findFirst({
      where: { userId, year, source: { in: ["carry-over", "baseline"] } },
      select: { id: true }
    });
    if (already) return;
    const kinds = (["leaves", "pies"] as const).filter((kind) => capped[kind] > 0);
    await tx.thanksgivingCatch.createMany({
      data: kinds.map((kind) => ({ userId, year, kind, count: capped[kind], caughtAt: now, source: "carry-over" }))
    });
    await tx.thanksgivingScore.upsert({
      where: { userId_year: { userId, year } },
      create: { userId, year, ...capped },
      update: { leaves: { increment: capped.leaves }, pies: { increment: capped.pies } }
    });
  });
}

export type HarvestBoard = { year: number; rows: RankedEntry[]; disqualified: DisqualifiedEntry[] };

/**
 * Everyone who caught something this year, ranked. Flagged accounts are disqualified: listed
 * apart, never ranked, so they can't win the contest. Names only: emails never reach the board.
 */
export async function loadHarvestBoard(now = new Date()): Promise<HarvestBoard> {
  const year = harvestYear(now);
  const scores = await prisma.thanksgivingScore.findMany({
    where: { year },
    select: {
      flaggedAt: true,
      userId: true,
      leaves: true,
      goldenLeaves: true,
      pies: true,
      wishbones: true,
      giantTurkeys: true,
      pardons: true,
      bonus: true,
      user: { select: { name: true, nickname: true } }
    }
  });
  const entries = scores.map(({ user, flaggedAt, ...counts }) => ({
    entry: { ...counts, name: user.nickname?.trim() || user.name?.trim() || "Someone" },
    flagged: flaggedAt !== null
  }));
  return {
    year,
    rows: rankBoard(entries.filter((item) => !item.flagged).map((item) => item.entry)),
    disqualified: listDisqualified(entries.filter((item) => item.flagged).map((item) => item.entry))
  };
}

/**
 * The board as it stood at `at`, from the catch log (accepted catches up to then, at their kind's
 * worth, doubled in harvest hour), for the people in `people` (normally those ranked now, so
 * disqualified accounts stay off). Someone with nothing by then isn't on it.
 */
export async function loadBoardAt(
  people: readonly { userId: string; name: string }[],
  at: Date,
  contest?: HarvestContest
): Promise<RankedEntry[]> {
  if (people.length === 0) return [];
  const year = harvestYear(at);
  const userIds = people.map((person) => person.userId);
  const hour = harvestHour(contest ?? (await getHolidayContests()).thanksgiving);
  const hourEnd = new Date(Math.min(hour.endsAt.getTime(), at.getTime()));
  const [sums, doubled] = await Promise.all([
    prisma.thanksgivingCatch.groupBy({
      by: ["userId", "kind"],
      where: { year, accepted: true, userId: { in: userIds }, caughtAt: { lte: at } },
      _sum: { count: true }
    }),
    hour.startsAt < hourEnd
      ? prisma.thanksgivingCatch.groupBy({
          by: ["userId", "kind"],
          where: { year, accepted: true, source: "play", userId: { in: userIds }, caughtAt: { gte: hour.startsAt, lt: hourEnd } },
          _sum: { count: true }
        })
      : Promise.resolve([])
  ]);
  const board = new Map<string, BoardEntry>(
    people.map((person) => [person.userId, { ...EMPTY_HARVEST, bonus: 0, userId: person.userId, name: person.name }])
  );
  for (const sum of sums) {
    const entry = board.get(sum.userId);
    const kind = sum.kind as HarvestKind;
    if (entry && kind in KIND_POINTS) board.set(sum.userId, { ...entry, [kind]: entry[kind] + (sum._sum.count ?? 0) });
  }
  for (const sum of doubled) {
    const entry = board.get(sum.userId);
    const kind = sum.kind as HarvestKind;
    if (!entry || !(kind in KIND_POINTS)) continue;
    const extra = (sum._sum.count ?? 0) * KIND_POINTS[kind] * (HARVEST_HOUR_MULTIPLIER - 1);
    board.set(sum.userId, { ...entry, bonus: entry.bonus + extra });
  }
  return rankBoard([...board.values()]);
}

/** Each ranked person's place 24 hours ago (loadBoardAt). Someone missing wasn't on the board then. */
export async function loadPastRanks(rows: readonly RankedEntry[], now = new Date()): Promise<Map<string, number>> {
  const past = await loadBoardAt(rows, new Date(now.getTime() - DAY_MS));
  return new Map(past.map((row) => [row.userId, row.rank]));
}
