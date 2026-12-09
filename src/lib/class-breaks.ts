import type { ClassBreak } from "@/src/lib/program-config";
import { addDaysToDateKey } from "@/src/lib/show-assignment";

/** How far past a final the first class back is looked for (covers winter break and summer). */
export const RESUME_SEARCH_DAYS = 120;

/**
 * One break per final of InFocus's period: it starts at the final and ends at the first class
 * after it that isn't a day off. `classDates` come from Paly's bell schedule, whose weekly rules
 * keep listing classes through holidays, so `isDayOff` must drop those.
 */
export function classBreaksFrom(input: {
  finals: readonly string[];
  classDates: readonly string[];
  isDayOff: (date: string) => boolean;
}): ClassBreak[] {
  const classes = [...new Set(input.classDates)].filter((date) => !input.isDayOff(date)).sort();
  return [...new Set(input.finals)].sort().map((final) => {
    const limit = addDaysToDateKey(final, RESUME_SEARCH_DAYS);
    const resume = classes.find((date) => date > final && date <= limit) ?? null;
    return { final, resume };
  });
}

/**
 * Producer meetings are the night before class. A night falls in a break when it is on or after
 * the final and the next day is still before the first class back. With no first class known
 * yet, the break runs RESUME_SEARCH_DAYS from the final, so a stale entry can't stop meetings for good.
 */
export function isClassBreakNight(date: string, breaks: readonly ClassBreak[]) {
  const nextDay = addDaysToDateKey(date, 1);
  return breaks.some(
    (entry) => date >= entry.final && nextDay < (entry.resume ?? addDaysToDateKey(entry.final, RESUME_SEARCH_DAYS))
  );
}
