import type { CalendarCrewRole } from "@/src/lib/calendar-show-content";
import { DEFAULT_EVENTS_POLICY, type EventsPolicy } from "@/src/lib/policy/events-policy";

/**
 * Spirit Week: each day's dress-up theme, which days have their own brunch filmers (on the others,
 * lunch filmers also film brunch) and the night rally. Set in Admin (events policy); the default
 * is 2026 (Mon Oct 5 – Fri Oct 9).
 */
type SpiritWeek = EventsPolicy["spiritWeek"];
const DEFAULT_SPIRIT_WEEK = DEFAULT_EVENTS_POLICY.spiritWeek;

/** The 2026 days, kept for callers that only need the default. */
export const SPIRIT_WEEK_DAYS = DEFAULT_SPIRIT_WEEK.days;

/** The day's theme, or null outside Spirit Week. Spirit Week days also get crew lists. */
export function spiritWeekTheme(dateKey: string, spiritWeek: SpiritWeek = DEFAULT_SPIRIT_WEEK): string | null {
  return spiritWeek.days.find((day) => day.date === dateKey)?.theme ?? null;
}

/** Crew lists producers fill for a Spirit Week day, in display order. Empty outside Spirit Week. */
export function spiritWeekCrewRoles(dateKey: string, spiritWeek: SpiritWeek = DEFAULT_SPIRIT_WEEK): CalendarCrewRole[] {
  if (!spiritWeekTheme(dateKey, spiritWeek)) return [];
  return [
    ...(spiritWeek.brunchFilmerDates.includes(dateKey) ? (["Brunch Filmers"] as const) : []),
    "Lunch Filmers",
    ...(dateKey === spiritWeek.nightRallyDate ? (["Night Rally Filmers"] as const) : []),
    "Editors"
  ];
}

/** Spirit Week days among `dateKeys`: each day's theme and crew lists (the iPhone app's calendar reads these). */
export function spiritWeekDaysIn(dateKeys: readonly string[], spiritWeek: SpiritWeek = DEFAULT_SPIRIT_WEEK) {
  const days: Record<string, { theme: string; crewRoles: CalendarCrewRole[] }> = {};
  for (const dateKey of dateKeys) {
    const theme = spiritWeekTheme(dateKey, spiritWeek);
    if (theme) days[dateKey] = { theme, crewRoles: spiritWeekCrewRoles(dateKey, spiritWeek) };
  }
  return days;
}

/**
 * The A3 toss for a Spirit Week recap show, from its calendar label
 * ("Spirit Week Day 2 Recap"). Null for any other show.
 */
export function spiritWeekRecapToss(label: string, spiritWeek: SpiritWeek = DEFAULT_SPIRIT_WEEK): string | null {
  const trimmed = label.trim();
  const match = /^spirit week day (\d+) recap$/i.exec(trimmed);
  const days = [...spiritWeek.days].sort((a, b) => a.date.localeCompare(b.date));
  const day = match ? days[Number(match[1]) - 1] : undefined;
  if (match && day) {
    return `Yesterday's theme was ${day.theme} - let's watch the InFocus Spirit Week Day ${match[1]} recap.`;
  }
  if (/spirit week/i.test(trimmed)) {
    return `Let's watch the InFocus ${trimmed}.`;
  }
  return null;
}
