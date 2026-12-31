import { CHRISTMAS_WINDOW } from "@/src/lib/christmas";
import { inWindowPacific, pacificDay } from "@/src/lib/season-window";
import { DEFAULT_EVENTS_POLICY, type ChristmasContestPolicy } from "@/src/lib/policy/events-policy";
import { contestScheduleFrom, isDarkAt, phaseOf, seesBoardAt, type ContestPhase, type ContestSchedule } from "@/src/lib/seasonal-contest";
import type { DisqualifiedSeasonEntry, RankedSeasonEntry, SeasonCounts, SeasonGame } from "@/src/lib/seasonal-game";

/**
 * The Christmas leaderboard (/christmas): presents, gingerbread men, cocoa and shooting stars
 * caught this season, counted on the server (SeasonalScore, season "christmas") from the batches
 * the web (components/christmas/christmas-tally.ts) and the Portal iPhone app send to
 * POST /api/christmas. Each catch goes through the same cheat checks as Thanksgiving's
 * (src/lib/thanksgiving-guard.ts judgeCatchesWith) with the limits below. Typed-secret spawns
 * (a gift rain, Santa called by typing his name) never count.
 */

export const CHRISTMAS_KINDS = ["gifts", "gingerbread", "cocoa", "stars"] as const;
export type ChristmasKind = (typeof CHRISTMAS_KINDS)[number];
export type ChristmasCounts = SeasonCounts<ChristmasKind>;
export type ChristmasRankedEntry = RankedSeasonEntry<ChristmasKind>;
export type ChristmasDisqualifiedEntry = DisqualifiedSeasonEntry<ChristmasKind>;

/** The board's year: Pacific, and the first of January (a day of slack) still belongs to December's board. */
export function christmasYear(now: Date): number {
  const [year, month] = pacificDay(now).split("-").map(Number);
  return month === 1 ? year - 1 : year;
}

/**
 * One visitor every 20–40 s per open tab: presents (40%, 1–3 falling, about 1 in 60 golden),
 * Santa's sleigh (8%, drops 3, and 5 more when clicked), a gingerbread man (18%), cocoa (20%,
 * at most 2 on screen) and a rare shooting star (6%, gone in about 3 s). The caps sit well above
 * what a lucky person with a couple of windows open can catch.
 */
export const CHRISTMAS_GAME: SeasonGame<ChristmasKind> = {
  season: "christmas",
  kinds: CHRISTMAS_KINDS,
  labels: { gifts: "Presents", gingerbread: "Gingerbread", cocoa: "Cocoa", stars: "Shooting stars" },
  points: { gifts: 1, gingerbread: 1, cocoa: 1, stars: 5 },
  rules: {
    gifts: { minAgeMs: 200, perMinute: 20, perHour: 300, perDay: 1_200 },
    gingerbread: { minAgeMs: 200, perMinute: 4, perHour: 40, perDay: 250 },
    cocoa: { minAgeMs: 200, perMinute: 4, perHour: 40, perDay: 250 },
    stars: { minAgeMs: 200, perMinute: 2, perHour: 15, perDay: 80 }
  },
  // No carry-over: nobody has Christmas counts from before the board (only super-admin previews), and
  // a device's own count is easy to edit, so it would be free contest points.
  carryOverCap: {},
  tiebreak: "stars",
  yearOf: christmasYear
};

/** A device's old local counts (`gifts`, `treats`) as kinds: treats come over as gingerbread. */
export function christmasCarryOverKinds(carry: { gifts: number; treats: number }): Partial<ChristmasCounts> {
  return { gifts: carry.gifts, gingerbread: carry.treats };
}

/**
 * Catches count only in season: from November 28 (Pacific, no slack, so a preview the day before never
 * scores) through December 28 (a day of slack at the end).
 */
export function acceptsChristmasCatches(now: Date): boolean {
  return pacificDay(now).slice(5) !== "11-27" && inWindowPacific(CHRISTMAS_WINDOW, now, 1);
}

/**
 * The contest, set in Admin (events policy, contests.christmas): whoever is first at the close
 * wins a pre-approved extension for their package group in the cycle running then
 * (src/server/christmas.ts works the cycle out from the date). Blind for the last hour; revealed
 * the next morning on the Portal and in Slack. The board keeps counting afterwards.
 */
export type ChristmasContest = ContestSchedule & {
  /** The board, its link and the popup start here. */
  opensAt: Date;
};

export function christmasContestFrom(policy: ChristmasContestPolicy): ChristmasContest {
  return { ...contestScheduleFrom(policy), opensAt: new Date(policy.opensAt) };
}

/** The 2026 contest (opens Nov 28; closes 11:59 PM Fri, Dec 11; reveal 8:00 AM Sat, Dec 12; one day): the default. */
export const CHRISTMAS_CONTEST: ChristmasContest = christmasContestFrom(DEFAULT_EVENTS_POLICY.contests.christmas);

/** The contest for `now`'s board year, or null (the configured close is in another year). */
export function christmasContestFor(now: Date, contest: ChristmasContest = CHRISTMAS_CONTEST): ChristmasContest | null {
  return christmasYear(now) === contest.year ? contest : null;
}

/** The leaderboard (its link, /christmas, the Class Board top five, the popup, the countdown): from the opening until the reveal. */
export function isChristmasLeaderboardOpen(now: Date, contest: ChristmasContest = CHRISTMAS_CONTEST): boolean {
  const time = now.getTime();
  return time >= contest.opensAt.getTime() && time < contest.revealAt.getTime();
}

export function christmasPhase(now: Date, contest: ChristmasContest = CHRISTMAS_CONTEST): ContestPhase {
  return phaseOf(contest, now);
}

export function isChristmasBoardHidden(now: Date, contest: ChristmasContest = CHRISTMAS_CONTEST): boolean {
  return isDarkAt(contest, now);
}

export function seesChristmasBoard(now: Date, role: string | null | undefined, contest: ChristmasContest = CHRISTMAS_CONTEST): boolean {
  return seesBoardAt(contest, now, role);
}

export function isChristmasContestOpen(now: Date, contest: ChristmasContest = CHRISTMAS_CONTEST): boolean {
  return now.getTime() <= contest.closesAt.getTime();
}

const ONE: Record<ChristmasKind, string> = { gifts: "present", gingerbread: "gingerbread man", cocoa: "cocoa", stars: "shooting star" };
const MANY: Record<ChristmasKind, string> = { gifts: "presents", gingerbread: "gingerbread men", cocoa: "cocoa", stars: "shooting stars" };

/** "12 presents · 1 shooting star": the kinds a person has caught, in board order. */
export function christmasBreakdown(counts: ChristmasCounts): string {
  return CHRISTMAS_KINDS.filter((kind) => counts[kind] > 0)
    .map((kind) => `${counts[kind]} ${counts[kind] === 1 ? ONE[kind] : MANY[kind]}`)
    .join(" · ");
}
