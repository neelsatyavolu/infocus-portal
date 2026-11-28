import { CHRISTMAS_WINDOW } from "@/src/lib/christmas";
import { HALLOWEEN_WINDOW } from "@/src/lib/halloween";
import { isInWindow, localMonthDay, type SeasonWindow } from "@/src/lib/season-window";
import { THANKSGIVING_WINDOW } from "@/src/lib/thanksgiving";

/**
 * Which seasonal themes exist and when, for the iPhone apps (GET /api/public/seasons). An app turns
 * a season on only if it is listed here; it checks the window in the device's local time, and when
 * several are in window the first in `priority` wins (Christmas takes over Nov 28–30). The windows
 * come from the same constants as the web's own checks (src/lib/halloween.ts, thanksgiving.ts,
 * christmas.ts).
 */

export type SeasonId = "halloween" | "thanksgiving" | "christmas";
export type SeasonEntry = SeasonWindow & { id: SeasonId };
export type SeasonsPayload = { seasons: SeasonEntry[]; priority: SeasonId[] };

export const SEASONS_PAYLOAD: SeasonsPayload = {
  seasons: [
    { id: "halloween", ...HALLOWEEN_WINDOW },
    { id: "thanksgiving", ...THANKSGIVING_WINDOW },
    { id: "christmas", ...CHRISTMAS_WINDOW }
  ],
  priority: ["christmas", "thanksgiving", "halloween"]
};

/** The season an app shows on `now` (its local time), by the payload's rules, or null. */
export function activeSeason(payload: SeasonsPayload, now: Date): SeasonId | null {
  const key = localMonthDay(now);
  const inWindow = new Set(payload.seasons.filter((season) => isInWindow(season, key)).map((season) => season.id));
  return payload.priority.find((id) => inWindow.has(id)) ?? null;
}
