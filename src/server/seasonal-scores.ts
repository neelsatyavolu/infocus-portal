import type { Prisma } from "@prisma/client";
import { prisma } from "@/src/lib/prisma";
import {
  addCounts,
  cappedCarryOver,
  emptyCounts,
  listSeasonDisqualified,
  rankSeason,
  readCounts,
  type DisqualifiedSeasonEntry,
  type RankedSeasonEntry,
  type SeasonCounts,
  type SeasonEntry,
  type SeasonGame
} from "@/src/lib/seasonal-game";
import {
  BOT_REASONS,
  emptyRecentFor,
  flagReason,
  judgeCatchesWith,
  RECENT_LOG_MS,
  REGULAR_TIMING_SAMPLES,
  type CatchInput,
  type CatchVerdict
} from "@/src/lib/thanksgiving-guard";

/**
 * Scores for the seasons after Thanksgiving (SeasonalScore / SeasonalCatch), for any SeasonGame
 * (src/lib/seasonal-game.ts): the same flow as src/server/thanksgiving-scores.ts (judge each
 * catch, log every verdict, add the accepted ones, flag script-like accounts), keyed by season.
 */

const DAY_MS = 24 * 60 * 60_000;

type Tx = Prisma.TransactionClient;

/** One person's batches for a season run one at a time, so the rate and click-speed checks see every catch. */
async function lockPlayer(tx: Tx, season: string, userId: string) {
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`${season}:${userId}`}))::text`;
}

function clickKinds<K extends string>(game: SeasonGame<K>): K[] {
  return game.kinds.filter((kind) => game.rules[kind].minAgeMs !== null);
}

async function loadRecent<K extends string>(tx: Tx, game: SeasonGame<K>, userId: string, year: number, now: number) {
  const rows = await tx.seasonalCatch.findMany({
    where: { userId, season: game.season, year, source: "play", caughtAt: { gte: new Date(now - DAY_MS - 60 * 60_000) } },
    orderBy: { caughtAt: "asc" },
    select: { kind: true, caughtAt: true, reactionMs: true, accepted: true }
  });
  const recent = emptyRecentFor(game.kinds);
  const clicks = clickKinds(game);
  for (const row of rows) {
    const kind = row.kind as K;
    if (!recent.kindTimes[kind]) continue;
    const at = row.caughtAt.getTime();
    if (at >= now - RECENT_LOG_MS) recent.logged.push({ kind, at, reactionMs: row.reactionMs });
    if (!row.accepted) continue;
    recent.kindTimes[kind].push(at);
    if (clicks.includes(kind)) recent.clickTimes.push(at);
  }
  return recent;
}

function acceptedCounts<K extends string>(game: SeasonGame<K>, verdicts: readonly CatchVerdict<K>[]): SeasonCounts<K> {
  return Object.fromEntries(
    game.kinds.map((kind) => [kind, verdicts.filter((verdict) => verdict.accepted && verdict.kind === kind).length])
  ) as SeasonCounts<K>;
}

/** Adds to a person's totals. Callers hold the player lock, so read-then-write can't lose a batch. */
async function addToScore<K extends string>(tx: Tx, game: SeasonGame<K>, userId: string, year: number, extra: Partial<SeasonCounts<K>>) {
  const where = { userId_season_year: { userId, season: game.season, year } };
  const existing = await tx.seasonalScore.findUnique({ where, select: { counts: true } });
  const counts = addCounts(game, readCounts(game, existing?.counts), extra);
  await tx.seasonalScore.upsert({
    where,
    create: { userId, season: game.season, year, counts },
    update: { counts }
  });
}

/** Flags the account when its rejections or click timing look like a script (thanksgiving-guard.ts). */
async function reviewPlayer<K extends string>(tx: Tx, game: SeasonGame<K>, userId: string, year: number) {
  const score = await tx.seasonalScore.findUnique({
    where: { userId_season_year: { userId, season: game.season, year } },
    select: { id: true, flaggedAt: true, reviewClearedAt: true }
  });
  if (!score || score.flaggedAt) return;
  const since = score.reviewClearedAt ?? new Date(0);
  const [botRejections, latest] = await Promise.all([
    tx.seasonalCatch.count({
      where: { userId, season: game.season, year, accepted: false, reason: { in: [...BOT_REASONS] }, receivedAt: { gt: since } }
    }),
    tx.seasonalCatch.findMany({
      where: { userId, season: game.season, year, accepted: true, source: "play", kind: { in: clickKinds(game) }, receivedAt: { gt: since } },
      orderBy: { caughtAt: "desc" },
      take: REGULAR_TIMING_SAMPLES + 10,
      select: { caughtAt: true, reactionMs: true }
    })
  ]);
  const oldestFirst = [...latest].reverse();
  const reason = flagReason({
    botRejections,
    clickTimes: oldestFirst.map((row) => row.caughtAt.getTime()),
    reactions: oldestFirst.flatMap((row) => (row.reactionMs === null ? [] : [row.reactionMs]))
  });
  if (reason) await tx.seasonalScore.update({ where: { id: score.id }, data: { flaggedAt: new Date(), flagReason: reason } });
}

export type RecordedBatch = { accepted: number; rejected: number };

/** Judges a device's batch of catches, logs every one with its verdict, adds the accepted ones, then checks whether to flag. */
export async function recordSeasonCatches<K extends string>(
  game: SeasonGame<K>,
  userId: string,
  input: { catches: readonly CatchInput<K>[]; sentAt: number; automation: boolean },
  now = new Date()
): Promise<RecordedBatch> {
  if (input.catches.length === 0) return { accepted: 0, rejected: 0 };
  const year = game.yearOf(now);
  const nowMs = now.getTime();
  const offsetMs = Number.isFinite(input.sentAt) ? nowMs - input.sentAt : 0;

  return prisma.$transaction(async (tx) => {
    await lockPlayer(tx, game.season, userId);
    const recent = await loadRecent(tx, game, userId, year, nowMs);
    const verdicts = judgeCatchesWith(game.rules, { catches: input.catches, now: nowMs, offsetMs, recent, automation: input.automation });
    await tx.seasonalCatch.createMany({
      data: verdicts.map((verdict) => ({
        userId,
        season: game.season,
        year,
        kind: verdict.kind,
        caughtAt: verdict.caughtAt,
        receivedAt: now,
        reactionMs: verdict.reactionMs,
        accepted: verdict.accepted,
        reason: verdict.reason
      }))
    });
    await addToScore(tx, game, userId, year, acceptedCounts(game, verdicts));
    await reviewPlayer(tx, game, userId, year);
    const accepted = verdicts.filter((verdict) => verdict.accepted).length;
    return { accepted, rejected: verdicts.length - accepted };
  });
}

/**
 * Once per person per year: a device's counts from before the server kept them, capped
 * (SeasonGame.carryOverCap) because a device's own count is easy to edit. Skipped for anyone
 * whose counts already came over. Returns whether anything was added.
 */
export async function carryOverSeason<K extends string>(
  game: SeasonGame<K>,
  userId: string,
  counts: Partial<Record<K, number>>,
  now = new Date()
): Promise<boolean> {
  const year = game.yearOf(now);
  const capped = cappedCarryOver(game, counts);
  const kinds = game.kinds.filter((kind) => (capped[kind] ?? 0) > 0);
  if (kinds.length === 0) return false;
  return prisma.$transaction(async (tx) => {
    await lockPlayer(tx, game.season, userId);
    const already = await tx.seasonalCatch.findFirst({
      where: { userId, season: game.season, year, source: "carry-over" },
      select: { id: true }
    });
    if (already) return false;
    await tx.seasonalCatch.createMany({
      data: kinds.map((kind) => ({ userId, season: game.season, year, kind, count: capped[kind] ?? 0, caughtAt: now, source: "carry-over" }))
    });
    await addToScore(tx, game, userId, year, capped);
    return true;
  });
}

export type SeasonBoard<K extends string> = {
  year: number;
  rows: RankedSeasonEntry<K>[];
  disqualified: DisqualifiedSeasonEntry<K>[];
};

function displayName(user: { name: string | null; nickname: string | null }) {
  return user.nickname?.trim() || user.name?.trim() || "Someone";
}

/** Everyone who caught something this year, ranked; flagged accounts listed apart. Names only, never emails. */
export async function loadSeasonBoard<K extends string>(game: SeasonGame<K>, now = new Date()): Promise<SeasonBoard<K>> {
  const year = game.yearOf(now);
  const scores = await prisma.seasonalScore.findMany({
    where: { season: game.season, year },
    select: { flaggedAt: true, userId: true, counts: true, bonus: true, user: { select: { name: true, nickname: true } } }
  });
  const entries = scores.map((score) => ({
    entry: { ...readCounts(game, score.counts), bonus: score.bonus, userId: score.userId, name: displayName(score.user) } as SeasonEntry<K>,
    flagged: score.flaggedAt !== null
  }));
  return {
    year,
    rows: rankSeason(game, entries.filter((item) => !item.flagged).map((item) => item.entry)),
    disqualified: listSeasonDisqualified(game, entries.filter((item) => item.flagged).map((item) => item.entry))
  };
}

/** The viewer's own counts this year (zeros when they haven't caught anything). */
export async function loadSeasonCounts<K extends string>(game: SeasonGame<K>, userId: string, now = new Date()): Promise<SeasonCounts<K>> {
  const score = await prisma.seasonalScore.findUnique({
    where: { userId_season_year: { userId, season: game.season, year: game.yearOf(now) } },
    select: { counts: true }
  });
  return score ? readCounts(game, score.counts) : emptyCounts(game);
}

/** The board as it stood at `at`, from the catch log, for the people in `people` (normally those ranked now). */
export async function loadSeasonBoardAt<K extends string>(
  game: SeasonGame<K>,
  people: readonly { userId: string; name: string }[],
  at: Date
): Promise<RankedSeasonEntry<K>[]> {
  if (people.length === 0) return [];
  const sums = await prisma.seasonalCatch.groupBy({
    by: ["userId", "kind"],
    where: { season: game.season, year: game.yearOf(at), accepted: true, userId: { in: people.map((person) => person.userId) }, caughtAt: { lte: at } },
    _sum: { count: true }
  });
  const board = new Map<string, SeasonEntry<K>>(
    people.map((person) => [person.userId, { ...emptyCounts(game), bonus: 0, userId: person.userId, name: person.name } as SeasonEntry<K>])
  );
  for (const sum of sums) {
    const entry = board.get(sum.userId);
    const kind = sum.kind as K;
    if (entry && game.kinds.includes(kind)) board.set(sum.userId, { ...entry, [kind]: entry[kind] + (sum._sum.count ?? 0) });
  }
  return rankSeason(game, [...board.values()]);
}

/** Each ranked person's place 24 hours ago. Someone missing wasn't on the board then. */
export async function loadSeasonPastRanks<K extends string>(
  game: SeasonGame<K>,
  rows: readonly RankedSeasonEntry<K>[],
  now = new Date()
): Promise<Map<string, number>> {
  const past = await loadSeasonBoardAt(game, rows, new Date(now.getTime() - DAY_MS));
  return new Map(past.map((row) => [row.userId, row.rank]));
}
