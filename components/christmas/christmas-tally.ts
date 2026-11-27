"use client";

import { createSeasonTally, countsFrom } from "@/components/seasonal/season-tally";
import { CHRISTMAS_KINDS, christmasYear } from "@/src/lib/christmas-board";

/**
 * Christmas catches for the leaderboard (POST /api/christmas), batched like Thanksgiving's
 * (components/seasonal/season-tally.ts), and the person's synced counts for the goodies..
 */
export const christmasTally = createSeasonTally({
  endpoint: "/api/christmas",
  kinds: CHRISTMAS_KINDS,
  carriedKey: "infocus-christmas-board-carried",
  year: () => christmasYear(new Date()),
  // No carry-over (see carryOverCap): this browser's old local counts stay local.
  readCarryOver: () => null,
  readCounts: (data) => {
    const body = data as { viewerCounts?: unknown; counts?: unknown } | null;
    return countsFrom(body?.viewerCounts ?? body?.counts, CHRISTMAS_KINDS);
  }
});
