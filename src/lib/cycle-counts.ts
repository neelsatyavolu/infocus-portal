import { z } from "zod";
import { LAST_S1_CYCLE_NUMBER } from "@/src/lib/package-grades";

/**
 * How many package cycles each semester has. Cycle numbers are fixed by semester: semester 1 is
 * stored cycles 1–3 and semester 2 is 4–6 (src/lib/package-grades.ts), so each holds 1 to 3.
 */
export const MIN_CYCLES_IN_SEMESTER = 1;
export const MAX_CYCLES_IN_SEMESTER = LAST_S1_CYCLE_NUMBER;
/** The highest stored cycle number any setting can turn on. */
export const LAST_CYCLE_NUMBER = LAST_S1_CYCLE_NUMBER + MAX_CYCLES_IN_SEMESTER;

const semesterCount = z.number().int().min(MIN_CYCLES_IN_SEMESTER).max(MAX_CYCLES_IN_SEMESTER);

export const cycleCountsSchema = z.object({ semester1: semesterCount, semester2: semesterCount });

export type CycleCounts = z.infer<typeof cycleCountsSchema>;

export const DEFAULT_CYCLE_COUNTS: CycleCounts = { semester1: 3, semester2: 3 };

function clampToSemester(value: number) {
  return Math.min(MAX_CYCLES_IN_SEMESTER, Math.max(MIN_CYCLES_IN_SEMESTER, Math.round(value)));
}

/**
 * Counts for a program saved before they were per semester. The old single number meant "per
 * semester" up to 3 (the overflow projection doubled it); 4–6 meant semester 1's three cycles
 * plus that many minus 3 in semester 2.
 */
export function cycleCountsFromLegacy(cyclesPerSemester: number): CycleCounts {
  if (cyclesPerSemester > LAST_S1_CYCLE_NUMBER) {
    return { semester1: MAX_CYCLES_IN_SEMESTER, semester2: clampToSemester(cyclesPerSemester - LAST_S1_CYCLE_NUMBER) };
  }
  const count = clampToSemester(cyclesPerSemester);
  return { semester1: count, semester2: count };
}

function range(first: number, count: number) {
  return Array.from({ length: count }, (_, index) => first + index);
}

export function semesterOneCycleNumbers(counts: CycleCounts) {
  return range(1, counts.semester1);
}

export function semesterTwoCycleNumbers(counts: CycleCounts) {
  return range(LAST_S1_CYCLE_NUMBER + 1, counts.semester2);
}

/** Every cycle the year plans, by stored number (semester 2 starts at 4). */
export function plannedCycleNumbers(counts: CycleCounts) {
  return [...semesterOneCycleNumbers(counts), ...semesterTwoCycleNumbers(counts)];
}

/**
 * The cycles the Portal turns on (tabs, rosters, grades): semester 1's until it is reset, then
 * semester 2's. Cycle Dates still lists both so semester 2 can be planned ahead.
 */
export function activeCycleNumbers(counts: CycleCounts, semesterOneReset: boolean) {
  return semesterOneReset ? semesterTwoCycleNumbers(counts) : semesterOneCycleNumbers(counts);
}
