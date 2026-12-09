import { DEFAULT_EVENTS_POLICY, type ThanksgivingContestPolicy } from "@/src/lib/policy/events-policy";
import { contestScheduleFrom, phaseOf, type ContestPhase, type ContestSchedule } from "@/src/lib/seasonal-contest";

/**
 * The Thanksgiving leaderboard (/thanksgiving): what each person caught this November, counted on
 * the server (ThanksgivingScore) so the class can compare. Browsers send what they caught in small
 * batches (components/thanksgiving/harvest-tally.ts), and each catch is judged by the cheat
 * checks in src/lib/thanksgiving-guard.ts.
 */

export const HARVEST_KINDS = ["leaves", "goldenLeaves", "pies", "wishbones", "giantTurkeys", "pardons"] as const;
export type HarvestKind = (typeof HARVEST_KINDS)[number];
export type HarvestCounts = Record<HarvestKind, number>;

export const HARVEST_LABELS: Record<HarvestKind, string> = {
  leaves: "Leaves",
  goldenLeaves: "Golden leaves",
  pies: "Pies",
  wishbones: "Wishbones",
  giantTurkeys: "Giant turkeys",
  pardons: "Pardons"
};

export const EMPTY_HARVEST: HarvestCounts = { leaves: 0, goldenLeaves: 0, pies: 0, wishbones: 0, giantTurkeys: 0, pardons: 0 };

/** Points per catch: a golden leaf (rare, and quick to fall) is worth five, everything else one. */
export const KIND_POINTS: Record<HarvestKind, number> = {
  leaves: 1,
  goldenLeaves: 5,
  pies: 1,
  wishbones: 1,
  giantTurkeys: 1,
  pardons: 1
};

/**
 * Points: each catch at its kind's worth, plus `bonus` (the extra points from catches made during
 * harvest hour, which count double; src/lib/thanksgiving-harvest-hour.ts).
 */
export function harvestTotal(counts: HarvestCounts & { bonus: number }): number {
  return HARVEST_KINDS.reduce((sum, kind) => sum + counts[kind] * KIND_POINTS[kind], counts.bonus);
}

/** `bonus`: harvest hour's extra points (each catch then counts twice). */
export type BoardEntry = HarvestCounts & { bonus: number; userId: string; name: string };
export type RankedEntry = BoardEntry & { total: number; rank: number };
/** A flagged account (src/lib/thanksgiving-guard.ts): shown under the ranks, never ranked or a winner. */
export type DisqualifiedEntry = BoardEntry & { total: number };

/** Disqualified accounts with something caught, most first. */
export function listDisqualified(entries: readonly BoardEntry[]): DisqualifiedEntry[] {
  return entries
    .map((entry) => ({ ...entry, total: harvestTotal(entry) }))
    .filter((entry) => entry.total > 0)
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
}

/**
 * Most points first (harvestTotal), then more pardons, then name. People who tie share
 * a rank (1, 2, 2, 4). Nobody with nothing caught is listed.
 */
export function rankBoard(entries: readonly BoardEntry[]): RankedEntry[] {
  const sorted = entries
    .map((entry) => ({ ...entry, total: harvestTotal(entry) }))
    .filter((entry) => entry.total > 0)
    .sort((a, b) => b.total - a.total || b.pardons - a.pardons || a.name.localeCompare(b.name));
  return sorted.map((entry) => {
    const first = sorted.findIndex((other) => other.total === entry.total && other.pardons === entry.pardons);
    return { ...entry, rank: first + 1 };
  });
}

/** The board's year: each November starts a fresh board. */
export function harvestYear(now: Date): number {
  return now.getFullYear();
}

/**
 * The contest, set in Admin (events policy, contests.thanksgiving): whoever is first on the board
 * at the close wins a pre-approved extension for a package group in the prize cycle
 * (src/server/thanksgiving-contest.ts): their own, or, if theirs already turned in its Final Cut,
 * a group still working that they pick (src/server/thanksgiving-prize.ts). Ranked by points
 * (harvestTotal). The last hour is blind: everyone but the super admin sees only their own points
 * until the winner is revealed. The board keeps counting afterwards.
 */
export type HarvestContest = ContestSchedule & {
  /** The prize goes to a group in this cycle. */
  prizeCycle: number;
  /** The window the secret double-points harvest hour falls in (src/lib/thanksgiving-harvest-hour.ts). */
  harvestHourWindow: { from: Date; to: Date };
};

export function harvestContestFrom(policy: ThanksgivingContestPolicy): HarvestContest {
  return {
    ...contestScheduleFrom(policy),
    prizeCycle: policy.prizeCycle,
    harvestHourWindow: { from: new Date(policy.harvestHourFrom), to: new Date(policy.harvestHourTo) }
  };
}

/** The 2026 contest (closes 11:59 PM Thu, Nov 5; reveal 8:00 AM Fri, Nov 6; Cycle 2, two days): the default. */
export const HARVEST_CONTEST: HarvestContest = harvestContestFrom(DEFAULT_EVENTS_POLICY.contests.thanksgiving);

/**
 * The contest for `now`'s year, or null. In a year without one (the configured close is in
 * another year) the leaves still fall and count, but nothing contest-specific (leaderboard page,
 * cheat review, prize, Slack posts) runs.
 */
export function harvestContestFor(now: Date, contest: HarvestContest = HARVEST_CONTEST): HarvestContest | null {
  return harvestYear(now) === contest.year ? contest : null;
}

/**
 * The leaderboard (its sidebar link, /thanksgiving, the Class Board top five, the popup and the
 * countdown strip) shows only in a contest year, until the winner is revealed.
 */
export function isLeaderboardOpen(now: Date, configured: HarvestContest = HARVEST_CONTEST): boolean {
  const contest = harvestContestFor(now, configured);
  return contest !== null && now.getTime() < contest.revealAt.getTime();
}

/**
 * Where a winner's prize went: their own Cycle 2 group, a group they gave it to, still to be
 * picked (their group already turned in its Final Cut), or nowhere (not on a Cycle 2 group: an
 * exec adds it by hand).
 */
export type PrizeStatus =
  | { kind: "own-group" }
  | { kind: "gifted"; to: string }
  | { kind: "choosing" }
  | { kind: "no-group" };

/** The contest once the winner has been revealed. */
export type ContestResult = {
  winners: Array<{ userId: string; name: string; prize: PrizeStatus }>;
  total: number;
};

/** The contest clock (src/lib/seasonal-contest.ts, shared with Christmas). */
export type { ContestPhase };

export function contestPhase(now: Date, contest: HarvestContest = HARVEST_CONTEST): ContestPhase {
  return phaseOf(contest, now);
}

/** The viewer's own points, ranked or disqualified (0 when they haven't caught anything). */
export function viewerPoints(
  board: { rows: readonly { userId: string; total: number }[]; disqualified: readonly { userId: string; total: number }[] },
  viewerId: string
): number {
  return [...board.rows, ...board.disqualified].find((entry) => entry.userId === viewerId)?.total ?? 0;
}

/** The standings are dark (the last hour, then until the reveal): only the super admin sees them. */
export function isBoardHidden(now: Date, contest: HarvestContest = HARVEST_CONTEST): boolean {
  const phase = contestPhase(now, contest);
  return phase === "blind" || phase === "closed";
}

/** Whether this role sees the standings now: everyone while the board is public, only the super admin while it's dark. */
export function seesBoard(now: Date, role: string | null | undefined, contest: HarvestContest = HARVEST_CONTEST): boolean {
  return !isBoardHidden(now, contest) || role === "SUPER_ADMIN";
}

export function isContestOpen(now: Date, contest: HarvestContest = HARVEST_CONTEST): boolean {
  return now.getTime() <= contest.closesAt.getTime();
}

/** Everyone ranked first (more than one only on an exact tie). */
export function contestWinners(rows: readonly RankedEntry[]): RankedEntry[] {
  return rows.filter((row) => row.rank === 1);
}

