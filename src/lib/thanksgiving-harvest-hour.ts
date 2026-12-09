import { HARVEST_CONTEST } from "@/src/lib/thanksgiving-board";

/**
 * Harvest hour: one hour, at a time nobody is told ahead, inside the contest's harvest hour window
 * (events policy, contests.thanksgiving; 2026: 4 to 8 PM Pacific on Thursday, November 5), when
 * every catch counts double. The server picks the hour from a secret
 * (src/server/thanksgiving-harvest-hour.ts), so this public code can't give it away; browsers only
 * learn it once it has started (GET /api/thanksgiving/status).
 */

export type HarvestHourWindow = { from: Date; to: Date };

/** The 2026 window (4:00 to 8:00 PM Pacific on Thursday, November 5): the default. */
export const HARVEST_HOUR_WINDOW: HarvestHourWindow = HARVEST_CONTEST.harvestHourWindow;

export const HARVEST_HOUR_MS = 60 * 60_000;
/** During harvest hour each catch counts this many times. */
export const HARVEST_HOUR_MULTIPLIER = 2;

export type HarvestHour = { startsAt: Date; endsAt: Date };

const MINUTE_MS = 60_000;

/** The hour from a secret-derived number: it starts on a whole minute and ends by the window's end. */
export function harvestHourFromSeed(seed: number, window: HarvestHourWindow = HARVEST_HOUR_WINDOW): HarvestHour {
  const from = window.from.getTime();
  const slots = Math.max(1, Math.floor((window.to.getTime() - from - HARVEST_HOUR_MS) / MINUTE_MS) + 1);
  const offset = Math.abs(Math.floor(seed)) % slots;
  const startsAt = new Date(from + offset * MINUTE_MS);
  return { startsAt, endsAt: new Date(startsAt.getTime() + HARVEST_HOUR_MS) };
}

export function inHarvestHour(hour: HarvestHour, at: Date | number): boolean {
  const time = typeof at === "number" ? at : at.getTime();
  return time >= hour.startsAt.getTime() && time < hour.endsAt.getTime();
}

/** The public window, when browsers check whether harvest hour has started. */
export function inHarvestHourWindow(now: Date | number, window: HarvestHourWindow = HARVEST_HOUR_WINDOW): boolean {
  const time = typeof now === "number" ? now : now.getTime();
  return time >= window.from.getTime() && time < window.to.getTime();
}
