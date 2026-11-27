"use client";

import { createSeasonTally, countsFrom } from "@/components/seasonal/season-tally";
import { HALLOWEEN_KINDS } from "@/src/lib/halloween-board";
import { pacificYear } from "@/src/lib/season-window";

/**
 * Halloween catches (POST /api/halloween), batched like Thanksgiving's
 * (components/seasonal/season-tally.ts), and the person's synced counts for the goodies..
 */
export const halloweenTally = createSeasonTally({
  endpoint: "/api/halloween",
  kinds: HALLOWEEN_KINDS,
  carriedKey: "infocus-halloween-carried",
  year: () => pacificYear(new Date()),
  // No carry-over (see carryOverCap): this browser's old local counts stay local.
  readCarryOver: () => null,
  readCounts: (data) => countsFrom(data, HALLOWEEN_KINDS)
});
