import { HALLOWEEN_WINDOW } from "@/src/lib/halloween";
import { inWindowPacific, pacificYear } from "@/src/lib/season-window";
import type { SeasonCounts, SeasonGame } from "@/src/lib/seasonal-game";

/**
 * Halloween's synced counts (GET / POST /api/halloween): pumpkins smashed and candy caught, kept
 * on the server (SeasonalScore, season "halloween") so the web and the Portal iPhone app show the
 * same totals. No leaderboard and no contest. Same cheat checks as the other seasons
 * (src/lib/thanksgiving-guard.ts judgeCatchesWith); typed secrets (a candy shower, the Konami
 * pumpkin rain) never count.
 */

export const HALLOWEEN_KINDS = ["pumpkins", "candy"] as const;
export type HalloweenKind = (typeof HALLOWEEN_KINDS)[number];
export type HalloweenCounts = SeasonCounts<HalloweenKind>;

/**
 * One visitor every 8–18 s per open tab: a pumpkin (26%, at most 3 on screen, each for 15 s) or
 * 3–5 falling candies (14%). The caps sit well above that with a couple of windows open.
 */
export const HALLOWEEN_GAME: SeasonGame<HalloweenKind> = {
  season: "halloween",
  kinds: HALLOWEEN_KINDS,
  labels: { pumpkins: "Pumpkins smashed", candy: "Candy" },
  points: { pumpkins: 1, candy: 1 },
  rules: {
    pumpkins: { minAgeMs: 200, perMinute: 8, perHour: 150, perDay: 600 },
    candy: { minAgeMs: 200, perMinute: 30, perHour: 500, perDay: 2_000 }
  },
  // No carry-over: 2026's season ended before the server kept counts, so 2027 starts fresh.
  carryOverCap: {},
  tiebreak: null,
  yearOf: pacificYear
};

/** A device's old local counts (`smashed`, `candy`) as kinds. */
export function halloweenCarryOverKinds(carry: { smashed: number; candy: number }): Partial<HalloweenCounts> {
  return { pumpkins: carry.smashed, candy: carry.candy };
}

/** Catches (and carry-overs) are taken only while Halloween is in season: Pacific, with a day of slack either side. */
export function acceptsHalloweenCatches(now: Date): boolean {
  return inWindowPacific(HALLOWEEN_WINDOW, now, 1);
}
