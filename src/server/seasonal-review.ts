import { prisma } from "@/src/lib/prisma";
import { readCounts, seasonTotal, type SeasonGame } from "@/src/lib/seasonal-game";
import { BOT_REASONS } from "@/src/lib/thanksgiving-guard";
import type { ReviewRow } from "@/src/server/thanksgiving-review";

/**
 * The exec cheat review for a seasonal leaderboard, the same as Thanksgiving's
 * (src/server/thanksgiving-review.ts): everyone with a score, flagged first, then by most
 * script-like rejections. `open` is whether the contest still runs (nothing to review after).
 */
export async function loadSeasonReviewRows<K extends string>(game: SeasonGame<K>, open: boolean, now = new Date()): Promise<ReviewRow[]> {
  if (!open) return [];
  const year = game.yearOf(now);
  const [scores, rejections] = await Promise.all([
    prisma.seasonalScore.findMany({
      where: { season: game.season, year },
      select: { userId: true, counts: true, bonus: true, flaggedAt: true, flagReason: true, user: { select: { name: true, nickname: true } } }
    }),
    prisma.seasonalCatch.groupBy({
      by: ["userId", "reason"],
      where: { season: game.season, year, accepted: false },
      _sum: { count: true }
    })
  ]);
  const rows = scores.map((score) => {
    const rejected = Object.fromEntries(
      rejections
        .filter((entry) => entry.userId === score.userId && entry.reason)
        .map((entry) => [entry.reason as string, entry._sum.count ?? 0])
    );
    return {
      userId: score.userId,
      name: score.user.nickname?.trim() || score.user.name?.trim() || "Someone",
      total: seasonTotal(game, { ...readCounts(game, score.counts), bonus: score.bonus }),
      flaggedAt: score.flaggedAt?.toISOString() ?? null,
      flagReason: score.flagReason,
      rejected,
      botLike: BOT_REASONS.reduce((sum, reason) => sum + (rejected[reason] ?? 0), 0)
    };
  });
  return rows.sort(
    (a, b) =>
      Number(Boolean(b.flaggedAt)) - Number(Boolean(a.flaggedAt)) || b.botLike - a.botLike || b.total - a.total || a.name.localeCompare(b.name)
  );
}

/** An exec flags an account (off the board, can't win) or clears it (forgiving the rejections so far). Only while `open`. */
export async function setSeasonReviewFlag<K extends string>(
  game: SeasonGame<K>,
  open: boolean,
  input: { userId: string; flagged: boolean; by: string },
  now = new Date()
) {
  if (!open) throw new Error("FORBIDDEN");
  const score = await prisma.seasonalScore.findUnique({
    where: { userId_season_year: { userId: input.userId, season: game.season, year: game.yearOf(now) } },
    select: { id: true }
  });
  if (!score) throw new Error("NOT_FOUND");
  await prisma.seasonalScore.update({
    where: { id: score.id },
    data: input.flagged
      ? { flaggedAt: now, flagReason: `Flagged by ${input.by}` }
      : { flaggedAt: null, flagReason: null, reviewClearedAt: now }
  });
}

/** True when the viewer's own account is flagged (they're off the board). */
export async function seasonViewerFlag<K extends string>(game: SeasonGame<K>, userId: string, now = new Date()) {
  const score = await prisma.seasonalScore.findUnique({
    where: { userId_season_year: { userId, season: game.season, year: game.yearOf(now) } },
    select: { flaggedAt: true }
  });
  return Boolean(score?.flaggedAt);
}
