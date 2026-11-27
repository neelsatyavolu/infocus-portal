import { CHRISTMAS_WINDOW } from "@/src/lib/christmas";
import { inWindowPacific, pacificDay } from "@/src/lib/season-window";
import { isDarkAt, phaseOf, seesBoardAt, type ContestPhase, type ContestSchedule } from "@/src/lib/seasonal-contest";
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
 * Catches count only in season: from November 29 (Pacific, no slack, so a preview the day before never
 * scores) through January 1 (a day of slack at the end).
 */
export function acceptsChristmasCatches(now: Date): boolean {
  return pacificDay(now).slice(5) !== "11-28" && inWindowPacific(CHRISTMAS_WINDOW, now, 1);
}

/**
 * The 2026 contest: whoever is first at 11:59 PM Pacific on Friday, December 11 wins a one-day
 * pre-approved extension for their package group in the cycle running then (src/server/christmas.ts
 * works the cycle out from the date). Blind from 11:00 PM; revealed at 8:00 AM Saturday on the
 * Portal and in Slack. The board keeps counting afterwards.
 */
export const CHRISTMAS_CONTEST: ContestSchedule & { opensAt: Date } = {
  year: 2026,
  /** The season's first day (Pacific): the board, its link and the popup start here. */
  opensAt: new Date("2026-11-29T00:00:00-08:00"),
  closesAt: new Date("2026-12-11T23:59:59.999-08:00"),
  closesLabel: "11:59 PM Fri, Dec 11",
  hiddenFrom: new Date("2026-12-11T23:00:00-08:00"),
  hiddenLabel: "11:00 PM",
  revealAt: new Date("2026-12-12T08:00:00-08:00"),
  revealLabel: "8:00 AM Sat, Dec 12",
  prizeDays: 1
};

/** The contest for `now`'s board year, or null (no other year has one). */
export function christmasContestFor(now: Date): typeof CHRISTMAS_CONTEST | null {
  return christmasYear(now) === CHRISTMAS_CONTEST.year ? CHRISTMAS_CONTEST : null;
}

/** The leaderboard (its link, /christmas, the Class Board top five, the popup, the countdown): from the season's start until the reveal. */
export function isChristmasLeaderboardOpen(now: Date): boolean {
  const time = now.getTime();
  return time >= CHRISTMAS_CONTEST.opensAt.getTime() && time < CHRISTMAS_CONTEST.revealAt.getTime();
}

export function christmasPhase(now: Date): ContestPhase {
  return phaseOf(CHRISTMAS_CONTEST, now);
}

export function isChristmasBoardHidden(now: Date): boolean {
  return isDarkAt(CHRISTMAS_CONTEST, now);
}

export function seesChristmasBoard(now: Date, role: string | null | undefined): boolean {
  return seesBoardAt(CHRISTMAS_CONTEST, now, role);
}

export function isChristmasContestOpen(now: Date): boolean {
  return now.getTime() <= CHRISTMAS_CONTEST.closesAt.getTime();
}

const ONE: Record<ChristmasKind, string> = { gifts: "present", gingerbread: "gingerbread man", cocoa: "cocoa", stars: "shooting star" };
const MANY: Record<ChristmasKind, string> = { gifts: "presents", gingerbread: "gingerbread men", cocoa: "cocoa", stars: "shooting stars" };

/** "12 presents · 1 shooting star": the kinds a person has caught, in board order. */
export function christmasBreakdown(counts: ChristmasCounts): string {
  return CHRISTMAS_KINDS.filter((kind) => counts[kind] > 0)
    .map((kind) => `${counts[kind]} ${counts[kind] === 1 ? ONE[kind] : MANY[kind]}`)
    .join(" · ");
}
