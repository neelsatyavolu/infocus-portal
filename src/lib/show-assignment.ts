import {
  FIRST_SHOW_DATE,
  earliestFirstShowDate,
  firstShowDateFor,
  resolveScheduleDay,
  toUtcDateKey,
  type ScheduleKind,
  type SchedulePolicy
} from "@/src/lib/school-schedule";

export { FIRST_SHOW_DATE };

export const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export type ScheduleOverrideMap = ReadonlyMap<string, { kind: ScheduleKind; label?: string }>;

export function isDateKey(value: string): value is string {
  return DATE_KEY_PATTERN.test(value);
}

export function dateKeyFromParts(year: number, month: number, day: number) {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Local calendar date — matches master calendar cells, not UTC. */
export function todayDateKey(now = new Date()) {
  return dateKeyFromParts(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function parseDateKeyUtc(dateKey: string) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

export function addDaysToDateKey(dateKey: string, days: number) {
  const date = parseDateKeyUtc(dateKey);
  date.setUTCDate(date.getUTCDate() + days);
  return toUtcDateKey(date);
}

/** Monday of the UTC week that contains `dateKey`. */
export function mondayDateKey(dateKey: string) {
  const weekday = parseDateKeyUtc(dateKey).getUTCDay();
  const offset = weekday === 0 ? 6 : weekday - 1;
  return addDaysToDateKey(dateKey, -offset);
}

/**
 * PA day in the same week as a show (Mon–Fri). Walks past class, holiday, and
 * earlier show days so Monday PA blocks both Wednesday and Friday.
 */
export function precedingPaDateKey(
  showDateKey: string,
  kindForDate: (dateKey: string) => ScheduleKind
) {
  const weekStart = mondayDateKey(showDateKey);
  for (let offset = 1; ; offset += 1) {
    const dateKey = addDaysToDateKey(showDateKey, -offset);
    if (dateKey < weekStart) {
      return null;
    }
    if (kindForDate(dateKey) === "PA") {
      return dateKey;
    }
  }
}

export function monthKeyFromDateKey(dateKey: string) {
  return dateKey.slice(0, 7);
}

export function formatShowDateLabel(dateKey: string) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric"
  });
}

export function formatShowDateShort(dateKey: string) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric"
  });
}

/** No show airs before its school year's first show. `policy` is the ClassPolicy (2026–27 when omitted). */
function searchStartDateKey(fromDateKey: string, policy?: SchedulePolicy) {
  const firstShow = firstShowDateFor(fromDateKey, policy);
  return fromDateKey < firstShow ? firstShow : fromDateKey;
}

export function nextUpcomingShowDate(
  fromDateKey: string,
  overrides?: ScheduleOverrideMap | null,
  options?: { includeToday?: boolean; policy?: SchedulePolicy }
) {
  const policy = options?.policy;
  const startKey = searchStartDateKey(fromDateKey, policy);
  const includeToday = startKey === fromDateKey ? (options?.includeToday ?? true) : true;
  for (let offset = includeToday ? 0 : 1; offset <= 90; offset += 1) {
    const dateKey = addDaysToDateKey(startKey, offset);
    if (resolveScheduleDay(dateKey, overrides, policy).kind === "SHOW") {
      return dateKey;
    }
  }
  return null;
}

export function listUpcomingShowDates(
  fromDateKey: string,
  count = 8,
  overrides?: ScheduleOverrideMap | null,
  policy?: SchedulePolicy
) {
  const startKey = searchStartDateKey(fromDateKey, policy);
  const dates: string[] = [];
  for (let offset = 0; offset <= 200 && dates.length < count; offset += 1) {
    const dateKey = addDaysToDateKey(startKey, offset);
    if (resolveScheduleDay(dateKey, overrides, policy).kind === "SHOW") {
      dates.push(dateKey);
    }
  }
  return dates;
}

/** Every SHOW day from the first air date (of any configured school year) through `endKey`, inclusive. */
export function listShowDatesThrough(endKey: string, overrides?: ScheduleOverrideMap | null, policy?: SchedulePolicy) {
  const firstShow = earliestFirstShowDate(policy);
  if (endKey < firstShow) {
    return [];
  }
  const dates: string[] = [];
  for (let dateKey = firstShow; dateKey <= endKey; dateKey = addDaysToDateKey(dateKey, 1)) {
    if (resolveScheduleDay(dateKey, overrides, policy).kind === "SHOW") {
      dates.push(dateKey);
    }
  }
  return dates;
}
