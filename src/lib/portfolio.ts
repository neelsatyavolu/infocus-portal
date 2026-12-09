import { z } from "zod";
import { DEFAULT_CLASS_POLICY } from "@/src/lib/class-policy";
import { semesterForDate, type SemesterPolicy } from "@/src/lib/livestream";

/**
 * A portfolio row can exist before it is graded (the student submitted a link first); its
 * points are null until then and count for neither earned nor possible points.
 */
export function portfolioPointsOrNull(points: number | null | undefined): number | null {
  return points ?? null;
}

/** Semester label (e.g. "2026-27 S1") the portfolio belongs to; the current one by default. */
export function currentPortfolioSemester(now: Date = new Date(), policy: SemesterPolicy = DEFAULT_CLASS_POLICY) {
  return semesterForDate(now, policy).label;
}

export const portfolioSemesterSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2} S[12]$/, `Semester must look like ${semesterForDate().label}.`);

export const portfolioLinkSchema = z
  .string()
  .trim()
  .max(2000, "Link is too long.")
  .url("Enter a full link starting with https://.")
  .refine((value) => value.toLowerCase().startsWith("https://"), "Use an https:// link.");
