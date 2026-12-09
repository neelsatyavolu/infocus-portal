/**
 * InFocus 2026–27 class / show schedule.
 *
 * - Monday: PA announcements (short period) — 10 participation pts
 * - Tuesday + Thursday: class meetings — 20 participation pts each
 * - Wednesday + Friday: show days (broadcast) from FIRST_SHOW_DATE. Not class meetings.
 * - Holidays / staff days: nothing (0 pts, not gradeable)
 * - Mondays with no class (NO_MONDAY_CLASS_2026_27): no PA, 0 pts
 * - Days before the school year's first participation day are not gradeable (0 pts)
 *
 * School years (first day, first show, first participation day) are edited in Admin →
 * Configuration. Helpers take them as an optional last argument (`policy`, the ClassPolicy);
 * without it they use the 2026–27 dates below. Holidays after 2026–27 come from Paly's school
 * calendar and the bell schedule (SchoolCalendarDay rows), not from this file.
 *
 * Show days stay on the master calendar / teleprompter. Participation is
 * scored on class days, not on air days.
 *
 * Days may be switched around holidays via ScheduleOverride rows (or the
 * overrideKind argument on participationPointsForDate).
 */

/**
 * First day participation can be graded in 2026–27, used only when no school years are passed.
 * Configured years use firstParticipationDateFor().
 */
export const FIRST_PARTICIPATION_DATE = "2026-08-18";

/**
 * First broadcast show of 2026–27: the default school year's firstShowDate, used only when no
 * school years are passed. Earlier Wed/Fri stay class days, not air dates.
 */
export const FIRST_SHOW_DATE = "2026-09-04";

export const PARTICIPATION_POINTS_PA = 10;
export const PARTICIPATION_POINTS_CLASS = 20;
/** @deprecated Show days are not scored. Use PARTICIPATION_POINTS_CLASS. */
export const PARTICIPATION_POINTS_SHOW = PARTICIPATION_POINTS_CLASS;
export const PARTICIPATION_POINTS_PER_WEEK = 50;

/** @deprecated Use PARTICIPATION_POINTS_PA */
export const PARTICIPATION_POINTS_MONDAY = PARTICIPATION_POINTS_PA;
/** @deprecated Use PARTICIPATION_POINTS_CLASS */
export const PARTICIPATION_POINTS_BLOCK_DAY = PARTICIPATION_POINTS_CLASS;

export type ScheduleKind = "PA" | "SHOW" | "NONE" | "HOLIDAY";

export type SchoolCalendarEntry = {
  date: string; // YYYY-MM-DD (UTC)
  kind: ScheduleKind;
  label: string;
  source: "seed" | "manual";
};

/** The parts of a school year (src/lib/program-config.ts) the schedule reads. */
export type ScheduleYear = {
  firstDay: string;
  lastDay: string;
  firstShowDate: string;
  firstParticipationDate?: string;
};

/** Optional last argument of the schedule helpers: pass the ClassPolicy. Omitted, the 2026–27 dates apply. */
export type SchedulePolicy = { schoolYears?: readonly ScheduleYear[] };

function addDays(dateKey: string, days: number) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

/** The school year a date belongs to: the latest one that started by then, else the first. Null with no years. */
export function scheduleYearFor(dateKey: string, policy?: SchedulePolicy): ScheduleYear | null {
  const years = [...(policy?.schoolYears ?? [])].sort((a, b) => a.firstDay.localeCompare(b.firstDay));
  if (years.length === 0) return null;
  return years.filter((year) => year.firstDay <= dateKey).at(-1) ?? years[0];
}

/** The first show of the school year `dateKey` belongs to. */
export function firstShowDateFor(dateKey: string, policy?: SchedulePolicy) {
  return scheduleYearFor(dateKey, policy)?.firstShowDate ?? FIRST_SHOW_DATE;
}

/** The earliest first show of any school year: nothing airs before it. */
export function earliestFirstShowDate(policy?: SchedulePolicy) {
  const years = policy?.schoolYears ?? [];
  if (years.length === 0) return FIRST_SHOW_DATE;
  return years.reduce((earliest, year) => (year.firstShowDate < earliest ? year.firstShowDate : earliest), years[0].firstShowDate);
}

/**
 * The first day participation is graded in a school year: the year's own date when set, else the
 * first Tuesday or Thursday class after the first week of school (2026–27: first day Thu Aug 13,
 * so Tue Aug 18). `isDayOff` skips holidays.
 */
export function firstParticipationDateFor(year: ScheduleYear, isDayOff: (dateKey: string) => boolean = isSeededHoliday) {
  if (year.firstParticipationDate) return year.firstParticipationDate;
  const weekday = utcWeekdayFromDateKey(year.firstDay);
  const nextMonday = addDays(year.firstDay, (8 - weekday) % 7 || 7);
  for (let offset = 0; offset < 60; offset += 1) {
    const date = addDays(nextMonday, offset);
    if (isParticipationClassWeekday(utcWeekdayFromDateKey(date)) && !isDayOff(date)) return date;
  }
  return nextMonday;
}

/** First gradeable participation day of the school year `dateKey` belongs to. */
export function participationStartFor(dateKey: string, policy?: SchedulePolicy) {
  const year = scheduleYearFor(dateKey, policy);
  return year ? firstParticipationDateFor(year) : FIRST_PARTICIPATION_DATE;
}

/** UTC weekday: 0=Sun … 6=Sat */
export function defaultScheduleKind(utcDay: number): ScheduleKind {
  if (utcDay === 1) return "PA";
  if (utcDay === 3 || utcDay === 5) return "SHOW";
  return "NONE";
}

/** The weekday rule for a date, before any holiday or calendar override. */
export function defaultKindForDateKey(dateKey: string, policy?: SchedulePolicy): ScheduleKind {
  const kind = defaultScheduleKind(utcWeekdayFromDateKey(dateKey));
  if (kind === "SHOW" && dateKey < firstShowDateFor(dateKey, policy)) {
    return "NONE";
  }
  return kind;
}

export function pointsForScheduleKind(kind: ScheduleKind): number {
  if (kind === "PA") return PARTICIPATION_POINTS_PA;
  return 0;
}

/** Tuesday / Thursday class meetings. */
export function isParticipationClassWeekday(utcDay: number) {
  return utcDay === 2 || utcDay === 4;
}

export function isShowDay(kind: ScheduleKind) {
  return kind === "SHOW";
}

/** A SHOW day with a calendar label (e.g. "Spirit Week Day 1 Recap"). Auto-queue skips these. */
export function isSpecialShowDay(day: { kind: ScheduleKind; label?: string | null }) {
  return day.kind === "SHOW" && Boolean(day.label?.trim());
}

export function isPaDay(kind: ScheduleKind) {
  return kind === "PA";
}

export function toUtcDateKey(date: Date): string {
  // Participation dates are stored as UTC midnight — always use UTC parts.
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function utcWeekdayFromDateKey(dateKey: string): number {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export function holidayLabelForDateKey(dateKey: string): string | null {
  return PAUSD_NO_SCHOOL_2026_27.find((entry) => entry.date === dateKey)?.label ?? null;
}

export type ResolvedScheduleDay = {
  date: string;
  kind: ScheduleKind;
  label: string;
};

/**
 * Resolve kind/label from a YYYY-MM-DD key (timezone-safe).
 * DB overrides win; otherwise seeded holidays; otherwise weekday defaults.
 */
export function resolveScheduleDay(
  dateKey: string,
  overrides?: ReadonlyMap<string, { kind: ScheduleKind; label?: string }> | null,
  policy?: SchedulePolicy
): ResolvedScheduleDay {
  const override = overrides?.get(dateKey);
  if (override) {
    return {
      date: dateKey,
      kind: override.kind,
      label: override.label?.trim() || holidayLabelForDateKey(dateKey) || ""
    };
  }

  if (isSeededHoliday(dateKey)) {
    return {
      date: dateKey,
      kind: "HOLIDAY",
      label: holidayLabelForDateKey(dateKey) ?? "No School"
    };
  }

  if (isNoMondayClass(dateKey)) {
    return {
      date: dateKey,
      kind: "NONE",
      label: NO_MONDAY_CLASS_2026_27.find((entry) => entry.date === dateKey)?.label ?? ""
    };
  }

  return {
    date: dateKey,
    kind: defaultKindForDateKey(dateKey, policy),
    label: ""
  };
}

/**
 * 2026–27 ONLY: PAUSD no-school / staff days that cancel InFocus activity, frozen as a fallback.
 * Paly's school calendar feed is a rolling window and no longer lists the early ones. Later years
 * come from Paly's school calendar (src/lib/school-holidays.ts) and bell schedule, written by the
 * daily calendar sync as SchoolCalendarDay rows; do not add later years here.
 * Source: PAUSD School Year Calendar 2026–27 and the Paly campus calendar.
 */
export const PAUSD_NO_SCHOOL_2026_27: ReadonlyArray<{ date: string; label: string }> = [
  // Pre-term staff (not student class days; included for calendar completeness)
  { date: "2026-08-10", label: "District Day" },
  { date: "2026-08-11", label: "Staff Development Day (9–12)" },
  { date: "2026-08-12", label: "Teacher Work Day" },

  { date: "2026-09-07", label: "Labor Day" },
  { date: "2026-10-02", label: "Staff Development Day" },
  { date: "2026-11-11", label: "Veterans Day" },

  // Thanksgiving break
  { date: "2026-11-23", label: "Thanksgiving Break" },
  { date: "2026-11-24", label: "Thanksgiving Break" },
  { date: "2026-11-25", label: "Thanksgiving Break" },
  { date: "2026-11-26", label: "Thanksgiving / Federal Holiday" },
  { date: "2026-11-27", label: "Thanksgiving Break" },

  // Winter break Dec 21 – Jan 4
  { date: "2026-12-21", label: "Winter Break" },
  { date: "2026-12-22", label: "Winter Break" },
  { date: "2026-12-23", label: "Winter Break" },
  { date: "2026-12-24", label: "Winter Break" },
  { date: "2026-12-25", label: "Winter Break / Christmas" },
  { date: "2026-12-26", label: "Winter Break" },
  { date: "2026-12-27", label: "Winter Break" },
  { date: "2026-12-28", label: "Winter Break" },
  { date: "2026-12-29", label: "Winter Break" },
  { date: "2026-12-30", label: "Winter Break" },
  { date: "2026-12-31", label: "Winter Break" },
  { date: "2027-01-01", label: "Winter Break / New Year's Day" },
  { date: "2027-01-02", label: "Winter Break" },
  { date: "2027-01-03", label: "Winter Break" },
  { date: "2027-01-04", label: "Teacher Work Day / Winter Break end" },

  { date: "2027-01-18", label: "Martin Luther King Jr. Day" },
  { date: "2027-02-12", label: "Local Holiday" },
  { date: "2027-02-15", label: "Presidents Day / Local Holiday" },
  { date: "2027-03-15", label: "Local Holiday" },
  { date: "2027-03-16", label: "Staff Development Day" },

  // Spring break
  { date: "2027-04-05", label: "Spring Break" },
  { date: "2027-04-06", label: "Spring Break" },
  { date: "2027-04-07", label: "Spring Break" },
  { date: "2027-04-08", label: "Spring Break" },
  { date: "2027-04-09", label: "Spring Break" },

  { date: "2027-05-31", label: "Memorial Day" }
];

/**
 * 2026–27 ONLY: Mondays when InFocus did not meet (no Monday schedule that week): no PA and no
 * participation. Later years come from Paly's bell schedule (src/lib/no-class-days.ts) or a day
 * set by hand in Admin; do not add dates here.
 */
export const NO_MONDAY_CLASS_2026_27: ReadonlyArray<{ date: string; label: string }> = [
  { date: "2026-09-28", label: "No Monday class" }
];

const SEEDED_HOLIDAY_KEYS = new Set(PAUSD_NO_SCHOOL_2026_27.map((entry) => entry.date));
const NO_MONDAY_CLASS_KEYS = new Set(NO_MONDAY_CLASS_2026_27.map((entry) => entry.date));

export function isSeededHoliday(dateKey: string) {
  return SEEDED_HOLIDAY_KEYS.has(dateKey);
}

export function isNoMondayClass(dateKey: string) {
  return NO_MONDAY_CLASS_KEYS.has(dateKey);
}

/**
 * Resolve the schedule kind for a UTC date.
 * `overrides` maps YYYY-MM-DD → ScheduleKind (from DB).
 */
export function scheduleKindForDate(
  date: Date,
  overrides?: ReadonlyMap<string, ScheduleKind> | null,
  policy?: SchedulePolicy
): ScheduleKind {
  const key = toUtcDateKey(date);
  const override = overrides?.get(key);
  if (override) {
    return override;
  }

  if (isSeededHoliday(key)) {
    return "HOLIDAY";
  }

  if (isNoMondayClass(key)) {
    return "NONE";
  }

  return defaultKindForDateKey(key, policy);
}

export function isParticipationGradeable(dateKey: string, policy?: SchedulePolicy) {
  return dateKey >= participationStartFor(dateKey, policy);
}

/**
 * Participation points possible for a given date.
 * Holidays, non-class days (Wed/Fri shows by default), and days before
 * the school year's first participation day return 0.
 */
export function participationPointsForDate(
  date: Date,
  overrides?: ReadonlyMap<string, ScheduleKind> | null,
  policy?: SchedulePolicy
) {
  if (!isParticipationGradeable(toUtcDateKey(date), policy)) {
    return 0;
  }
  const kind = scheduleKindForDate(date, overrides, policy);
  if (kind === "HOLIDAY") {
    return 0;
  }
  if (kind === "PA") {
    return PARTICIPATION_POINTS_PA;
  }
  if (isParticipationClassWeekday(date.getUTCDay())) {
    return PARTICIPATION_POINTS_CLASS;
  }
  return 0;
}

/** Mon–Fri max for a week starting at UTC Monday midnight. Holidays / pre-term days count as 0. */
export function participationPointsForWeek(
  weekStart: Date,
  overrides?: ReadonlyMap<string, ScheduleKind> | null,
  policy?: SchedulePolicy
) {
  let total = 0;
  for (let offset = 0; offset < 5; offset += 1) {
    const date = new Date(weekStart.getTime() + offset * 24 * 60 * 60 * 1000);
    total += participationPointsForDate(date, overrides, policy);
  }
  return total;
}

export function sumParticipationMax(days: ReadonlyArray<{ maxPoints: number }>) {
  return days.reduce((total, day) => total + day.maxPoints, 0);
}

export function seededCalendarEntries(): SchoolCalendarEntry[] {
  const holidays = PAUSD_NO_SCHOOL_2026_27.map((entry) => ({
    date: entry.date,
    kind: "HOLIDAY" as const,
    label: entry.label,
    source: "seed" as const
  }));
  const noMondayClass = NO_MONDAY_CLASS_2026_27.map((entry) => ({
    date: entry.date,
    kind: "NONE" as const,
    label: entry.label,
    source: "seed" as const
  }));
  return [...holidays, ...noMondayClass];
}
