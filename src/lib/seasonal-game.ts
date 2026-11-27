import type { KindRule } from "@/src/lib/thanksgiving-guard";

/**
 * A season's catch game, described as data so one set of server code (src/server/seasonal-*.ts)
 * runs every season after Thanksgiving: its kinds, their points, the cheat-check limits per kind
 * (src/lib/thanksgiving-guard.ts judgeCatchesWith), how much a device's old local count may carry
 * over, and which year a moment belongs to. Christmas (src/lib/christmas-board.ts) and Halloween
 * (src/lib/halloween-board.ts) are the two today. Scores live in SeasonalScore / SeasonalCatch.
 */
export type SeasonGame<K extends string> = {
  season: "christmas" | "halloween";
  kinds: readonly K[];
  labels: Record<K, string>;
  points: Record<K, number>;
  rules: Record<K, KindRule>;
  /** Most of each kind one person's carry-over may bring (once per person per year). */
  carryOverCap: Partial<Record<K, number>>;
  /** On equal points, more of this kind ranks first (then name). */
  tiebreak: K | null;
  yearOf: (now: Date) => number;
};

export type SeasonCounts<K extends string> = Record<K, number>;
export type SeasonEntry<K extends string> = SeasonCounts<K> & { bonus: number; userId: string; name: string };
export type RankedSeasonEntry<K extends string> = SeasonEntry<K> & { total: number; rank: number };
export type DisqualifiedSeasonEntry<K extends string> = SeasonEntry<K> & { total: number };

function whole(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

export function emptyCounts<K extends string>(game: SeasonGame<K>): SeasonCounts<K> {
  return Object.fromEntries(game.kinds.map((kind) => [kind, 0])) as SeasonCounts<K>;
}

/** A stored `counts` value (JSON) as whole counts for each of the game's kinds; anything else is dropped. */
export function readCounts<K extends string>(game: SeasonGame<K>, stored: unknown): SeasonCounts<K> {
  const source = stored && typeof stored === "object" ? (stored as Record<string, unknown>) : {};
  return Object.fromEntries(game.kinds.map((kind) => [kind, whole(source[kind])])) as SeasonCounts<K>;
}

/** `base` plus `extra`, kind by kind. */
export function addCounts<K extends string>(game: SeasonGame<K>, base: SeasonCounts<K>, extra: Partial<SeasonCounts<K>>): SeasonCounts<K> {
  return Object.fromEntries(game.kinds.map((kind) => [kind, base[kind] + (extra[kind] ?? 0)])) as SeasonCounts<K>;
}

/** Points: each catch at its kind's worth, plus `bonus`. */
export function seasonTotal<K extends string>(game: SeasonGame<K>, entry: SeasonCounts<K> & { bonus: number }): number {
  return game.kinds.reduce((sum, kind) => sum + entry[kind] * game.points[kind], entry.bonus);
}

/** Most points first, then more of the tiebreak kind, then name. Ties share a rank (1, 2, 2, 4). Nobody with nothing is listed. */
export function rankSeason<K extends string>(game: SeasonGame<K>, entries: readonly SeasonEntry<K>[]): RankedSeasonEntry<K>[] {
  const tie = (entry: SeasonEntry<K>) => (game.tiebreak ? entry[game.tiebreak] : 0);
  const sorted = entries
    .map((entry) => ({ ...entry, total: seasonTotal(game, entry) }))
    .filter((entry) => entry.total > 0)
    .sort((a, b) => b.total - a.total || tie(b) - tie(a) || a.name.localeCompare(b.name));
  return sorted.map((entry) => {
    const first = sorted.findIndex((other) => other.total === entry.total && tie(other) === tie(entry));
    return { ...entry, rank: first + 1 };
  });
}

/** Disqualified accounts with something caught, most first. */
export function listSeasonDisqualified<K extends string>(
  game: SeasonGame<K>,
  entries: readonly SeasonEntry<K>[]
): DisqualifiedSeasonEntry<K>[] {
  return entries
    .map((entry) => ({ ...entry, total: seasonTotal(game, entry) }))
    .filter((entry) => entry.total > 0)
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
}

/** A device's old local counts, made whole and capped per kind (kinds with no cap never carry over). */
export function cappedCarryOver<K extends string>(game: SeasonGame<K>, counts: Partial<Record<K, number>>): Partial<SeasonCounts<K>> {
  return Object.fromEntries(
    game.kinds.flatMap((kind) => {
      const cap = game.carryOverCap[kind];
      if (cap === undefined) return [];
      const value = Math.min(whole(counts[kind]), cap);
      return value > 0 ? [[kind, value]] : [];
    })
  ) as Partial<SeasonCounts<K>>;
}
