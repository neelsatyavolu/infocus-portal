"use client";

import { createSeasonTally, countsFrom } from "@/components/seasonal/season-tally";
import { readChristmasPrefs } from "@/src/lib/christmas";
import { CHRISTMAS_KINDS, christmasYear } from "@/src/lib/christmas-board";

/**
 * Christmas catches for the leaderboard (POST /api/christmas), batched like Thanksgiving's
 * (components/seasonal/season-tally.ts), and the person's synced counts for the goodies. This
 * browser's old `gifts` / `treats` counts go over once (treats become gingerbread on the server).
 */
export const christmasTally = createSeasonTally({
  endpoint: "/api/christmas",
  kinds: CHRISTMAS_KINDS,
  carriedKey: "infocus-christmas-board-carried",
  year: () => christmasYear(new Date()),
  readCarryOver: () => {
    const { gifts, treats } = readChristmasPrefs();
    return gifts > 0 || treats > 0 ? { gifts, treats } : null;
  },
  readCounts: (data) => {
    const body = data as { viewerCounts?: unknown; counts?: unknown } | null;
    return countsFrom(body?.viewerCounts ?? body?.counts, CHRISTMAS_KINDS);
  }
});
