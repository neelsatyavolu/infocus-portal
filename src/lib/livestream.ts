/**
 * Livestream master tracker — semester windows and hour-based credit.
 *
 * Full credit takes `grading.livestream.requiredHours` a semester (8 by default). Partial is
 * proportional (4 of 8 hours = 50%). Points scale against requiredHours × pointsPerHour (40).
 * Appointed livestream managers instead need 4 managed livestreams.
 *
 * Semester windows come from the configured school years (ClassPolicy.schoolYears):
 *   S1: first day of school – `semesterOneEnd`, else the Friday of December finals week
 *       (from the class period's finals in ClassPolicy.classBreaks), else Dec 18
 *   S2: `semesterTwoStart`, else the first class after that final, else Jan 5 – last day of school
 * A year nobody has set up uses the fixed dates (Aug 13 – Dec 18, Jan 5 – Jun 3).
 */

import { DEFAULT_CLASS_POLICY, type ClassPolicy } from "@/src/lib/class-policy";
import type { ClassBreak } from "@/src/lib/program-config";

/** The 2026–27 value. Code that grades or shows the requirement reads livestreamRequiredHours(policy). */
export const REQUIRED_LIVESTREAM_HOURS = DEFAULT_CLASS_POLICY.grading.livestream.requiredHours;
/** The 2026–27 value. New events take grading.livestream.capacity from the policy. */
export const DEFAULT_LIVESTREAM_CAPACITY = DEFAULT_CLASS_POLICY.grading.livestream.capacity;

/** What semester dates are read from. A full ClassPolicy works. */
export type SemesterPolicy = Pick<ClassPolicy, "schoolYears" | "classBreaks">;
/** What livestream credit is read from. A full ClassPolicy works. */
export type LivestreamCreditPolicy = { grading: Pick<ClassPolicy["grading"], "livestream"> };

export type SemesterTerm = 1 | 2;

export type AcademicSemester = {
  /** Calendar year the academic year starts (e.g. 2025 for 2025–26). */
  academicYearStart: number;
  term: SemesterTerm;
  /** e.g. "2025-26 S1" */
  label: string;
  /** Inclusive start (UTC midnight). */
  start: Date;
  /** Inclusive end (UTC end-of-day). */
  end: Date;
};

function utcDate(year: number, month: number, day: number, endOfDay = false): Date {
  if (endOfDay) {
    return new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999));
  }
  return new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
}

function dateFromKey(dateKey: string, endOfDay = false): Date {
  const [year, month, day] = dateKey.split("-").map(Number);
  return utcDate(year, month, day, endOfDay);
}

/** The class period's December final for the year starting `academicYearStart` (Nov–Jan), if synced. */
function winterBreak(academicYearStart: number, breaks: readonly ClassBreak[]): ClassBreak | null {
  const from = `${academicYearStart}-11-01`;
  const to = `${academicYearStart + 1}-01-31`;
  const inWindow = breaks.filter((entry) => entry.final >= from && entry.final <= to);
  return inWindow.sort((a, b) => a.final.localeCompare(b.final)).at(-1) ?? null;
}

/** End of the Friday in the Monday–Sunday week of `dateKey`. */
function fridayOfWeekEnd(dateKey: string): Date {
  const date = dateFromKey(dateKey, true);
  const weekday = date.getUTCDay();
  date.setUTCDate(date.getUTCDate() + 5 - (weekday === 0 ? 7 : weekday));
  return date;
}

export function semesterBounds(
  academicYearStart: number,
  term: SemesterTerm,
  policy: SemesterPolicy = DEFAULT_CLASS_POLICY
): AcademicSemester {
  const yy = String(academicYearStart + 1).slice(-2);
  const year = policy.schoolYears.find((entry) => Number(entry.firstDay.slice(0, 4)) === academicYearStart);
  const winter = winterBreak(academicYearStart, policy.classBreaks);
  if (term === 1) {
    return {
      academicYearStart,
      term: 1,
      label: `${academicYearStart}-${yy} S1`,
      start: year ? dateFromKey(year.firstDay) : utcDate(academicYearStart, 8, 13),
      end: year?.semesterOneEnd
        ? dateFromKey(year.semesterOneEnd, true)
        : winter
          ? fridayOfWeekEnd(winter.final)
          : utcDate(academicYearStart, 12, 18, true)
    };
  }

  const start = year?.semesterTwoStart ?? winter?.resume;
  return {
    academicYearStart,
    term: 2,
    label: `${academicYearStart}-${yy} S2`,
    start: start ? dateFromKey(start) : utcDate(academicYearStart + 1, 1, 5),
    end: year ? dateFromKey(year.lastDay, true) : utcDate(academicYearStart + 1, 6, 3, true)
  };
}

/**
 * Map a date onto the academic semester it falls in. Winter break counts as S1 (until S2
 * starts) and summer as the S2 just finished (until the next first day of school).
 */
export function semesterForDate(date: Date = new Date(), policy: SemesterPolicy = DEFAULT_CLASS_POLICY): AcademicSemester {
  const y = date.getUTCFullYear();
  const t = date.getTime();
  const academicYearStart = t >= semesterBounds(y, 1, policy).start.getTime() ? y : y - 1;
  const second = semesterBounds(academicYearStart, 2, policy);
  return t >= second.start.getTime() ? second : semesterBounds(academicYearStart, 1, policy);
}

/** The school year `date` falls in, e.g. "2026–27" (summer counts as the year just finished). */
export function schoolYearLabel(date: Date = new Date(), policy: SemesterPolicy = DEFAULT_CLASS_POLICY) {
  const start = semesterForDate(date, policy).academicYearStart;
  return `${start}–${String(start + 1).slice(-2)}`;
}

export function isDateInSemester(date: Date, semester: AcademicSemester) {
  const t = date.getTime();
  return t >= semester.start.getTime() && t <= semester.end.getTime();
}

/**
 * Livestream grades post for everyone two weeks before the semester ends, at midnight Pacific
 * (S1: December 4, PST; S2: May 20, PDT). Students who finish earlier are graded right away.
 */
export function livestreamGradeDeadline(semester: AcademicSemester) {
  const end = semester.end;
  const pacificMidnightUtcHour = semester.term === 1 ? 8 : 7;
  return new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate() - 14, pacificMidnightUtcHour));
}

export function livestreamGradesReleased(at: Date, semester = semesterForDate(at)) {
  return at.getTime() >= livestreamGradeDeadline(semester).getTime();
}

/** Hours of livestream work a semester for full credit. */
export function livestreamRequiredHours(policy: LivestreamCreditPolicy = DEFAULT_CLASS_POLICY) {
  return policy.grading.livestream.requiredHours;
}

/** Full livestream credit in points: requiredHours × pointsPerHour (40 by default). */
export function livestreamMaxPoints(policy: LivestreamCreditPolicy = DEFAULT_CLASS_POLICY) {
  const { requiredHours, pointsPerHour } = policy.grading.livestream;
  return requiredHours * pointsPerHour;
}

/** Fraction of full credit from completed hours (0–1). */
export function livestreamCreditFraction(completedHours: number, policy: LivestreamCreditPolicy = DEFAULT_CLASS_POLICY) {
  if (!Number.isFinite(completedHours) || completedHours <= 0) {
    return 0;
  }
  return Math.min(1, completedHours / livestreamRequiredHours(policy));
}

/**
 * Convert completed hours → package-category livestream points.
 * Required hours → livestreamMaxPoints (40); half → 20; over-hours capped at max.
 */
export function livestreamPointsFromHours(completedHours: number, policy: LivestreamCreditPolicy = DEFAULT_CLASS_POLICY): number {
  return Math.round(livestreamCreditFraction(completedHours, policy) * livestreamMaxPoints(policy));
}

/** Appointed livestream managers earn credit per managed livestream instead of hours. */
export const REQUIRED_MANAGED_LIVESTREAMS = 4;

/** 4 managed → livestreamMaxPoints (40; 10 each); extra managed events are capped. */
export function livestreamPointsFromManagedCount(managedCount: number, policy: LivestreamCreditPolicy = DEFAULT_CLASS_POLICY): number {
  const counted = Math.min(REQUIRED_MANAGED_LIVESTREAMS, Math.max(0, Math.floor(managedCount)));
  return (counted * livestreamMaxPoints(policy)) / REQUIRED_MANAGED_LIVESTREAMS;
}

/**
 * What a student's livestream progress counts: managed livestreams for appointed managers
 * (`managedCount` is null for everyone else), completed hours otherwise.
 */
export function livestreamProgress(input: {
  hours: number;
  requiredHours: number;
  managedCount: number | null | undefined;
}): { done: number; required: number; unit: "managed" | "hours" } {
  if (input.managedCount !== null && input.managedCount !== undefined) {
    return { done: input.managedCount, required: REQUIRED_MANAGED_LIVESTREAMS, unit: "managed" };
  }
  return { done: input.hours, required: input.requiredHours, unit: "hours" };
}

/** Schedule order: today and later first, then events from earlier days (each by date). */
export function upcomingLivestreamsFirst<T extends { startsAt: string | Date }>(events: T[], now: Date = new Date()): T[] {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const isPast = (event: T) => new Date(event.startsAt).getTime() < today;
  return [...events.filter((event) => !isPast(event)), ...events.filter(isPast)];
}

export type CapacityTone = "full" | "one" | "open";

export function capacityTone(attendeeCount: number, capacity: number): CapacityTone {
  const open = Math.max(0, capacity - attendeeCount);
  if (open <= 0) return "full";
  if (open === 1) return "one";
  return "open";
}

export const LIVESTREAM_STATUS_LABELS = {
  SCHEDULED: "Scheduled",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled"
} as const;

export const LIVESTREAM_AVAILABILITY_LABELS = {
  PUBLIC: "Public",
  UNLISTED: "Unlisted",
  UNCONFIRMED: "Unconfirmed"
} as const;

/** Zero event hours cancels credit for everyone, including individual overrides. */
export function livestreamAttendeeHours(eventHours: number | null, creditHours: number | null) {
  if (!eventHours) return 0;
  return creditHours ?? eventHours;
}
