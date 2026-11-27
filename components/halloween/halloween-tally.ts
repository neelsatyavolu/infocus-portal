"use client";

import { createSeasonTally, countsFrom } from "@/components/seasonal/season-tally";
import { readHalloweenPrefs } from "@/src/lib/halloween";
import { HALLOWEEN_KINDS } from "@/src/lib/halloween-board";
import { pacificYear } from "@/src/lib/season-window";

/**
 * Halloween catches (POST /api/halloween), batched like Thanksgiving's
 * (components/seasonal/season-tally.ts), and the person's synced counts for the goodies. This
 * browser's old `smashed` / `candy` counts go over once.
 */
export const halloweenTally = createSeasonTally({
  endpoint: "/api/halloween",
  kinds: HALLOWEEN_KINDS,
  carriedKey: "infocus-halloween-carried",
  year: () => pacificYear(new Date()),
  readCarryOver: () => {
    const { smashed, candy } = readHalloweenPrefs();
    return smashed > 0 || candy > 0 ? { smashed, candy } : null;
  },
  readCounts: (data) => countsFrom(data, HALLOWEEN_KINDS)
});
