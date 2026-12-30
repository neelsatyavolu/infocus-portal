import type { ZodIssue } from "zod";

/** One bad value: its dotted path in the program config ("grading.late.latePenaltyPercent") and what is wrong. */
export type PolicyFieldError = { path: string; message: string };

/**
 * Plain names for the class rules' fields, for error messages ("Late penalty: must be 100 or
 * less."). Array rows drop their index from the path ("events.spiritWeek.days.theme").
 */
export const POLICY_FIELD_LABELS: Readonly<Record<string, string>> = {
  "grading.weights.packages": "Packages weight",
  "grading.weights.participation": "Participation weight",
  "grading.weights.portfolio": "Portfolio weight",
  "grading.participation.paPoints": "PA day points",
  "grading.participation.classPoints": "Class day points",
  "grading.packages.finalCutPoints": "Final cut points",
  "grading.packages.checkInPoints": "Check-in points",
  "grading.packages.associateRequired.s1": "Associate producer packages, semester 1",
  "grading.packages.associateRequired.s2": "Associate producer packages, semester 2",
  "grading.packages.revisionCapPercent": "Revision cap",
  "grading.packages.execSignoffs": "Exec approvals",
  "grading.packages.controversialSignoffs": "Exec approvals for a controversial package",
  "grading.late.extensionApprovals": "Extension approvals",
  "grading.late.latePenaltyPercent": "Late penalty",
  "grading.late.severePenaltyPercent": "Very late penalty",
  "grading.late.severeAfterDays": "Very late after",
  "grading.livestream.requiredHours": "Hours for full credit",
  "grading.livestream.pointsPerHour": "Points per hour",
  "grading.livestream.capacity": "People per livestream",
  "grading.portfolioPoints": "Portfolio points",
  "meetings.weekdays": "Meeting days",
  "meetings.time": "Start time",
  "meetings.durationMinutes": "Length",
  "events.spiritWeek.days": "Spirit Week days",
  "events.spiritWeek.days.date": "Spirit Week day",
  "events.spiritWeek.days.theme": "Spirit Week theme",
  "events.spiritWeek.brunchFilmerDates": "Brunch filmer days",
  "events.spiritWeek.nightRallyDate": "Night rally",
  "events.interviewDays": "Interview days",
  "events.interviewDays.date": "Interview day",
  "events.interviewDays.count": "Interview slots"
};

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

/** A zod issue in words an exec can act on ("Must be 100 or less."). Custom (refine) messages pass through. */
export function issueMessage(issue: ZodIssue): string {
  switch (issue.code) {
    case "invalid_type":
      if (issue.expected === "int") return "Use a whole number.";
      if (issue.expected === "number") return "Enter a number.";
      // Zod says what it received only in the message.
      if (/received (undefined|null)$/.test(issue.message)) return "Fill this in.";
      return "This value isn't valid.";
    case "too_small":
      if (issue.origin === "array") return `Add at least ${plural(Number(issue.minimum), "item")}.`;
      if (issue.origin === "string") return "Fill this in.";
      return issue.inclusive ? `Must be ${issue.minimum} or more.` : `Must be more than ${issue.minimum}.`;
    case "too_big":
      if (issue.origin === "array") return `Keep it to ${plural(Number(issue.maximum), "item")} or fewer.`;
      if (issue.origin === "string") return `Keep it to ${issue.maximum} characters or fewer.`;
      return issue.inclusive ? `Must be ${issue.maximum} or less.` : `Must be less than ${issue.maximum}.`;
    case "invalid_format":
      return "Use the format shown (dates as YYYY-MM-DD, times as HH:MM).";
    case "not_multiple_of":
      return `Must be a multiple of ${issue.divisor}.`;
    default:
      return issue.message;
  }
}

/** Issues → one error per path, `prefix` first ("grading"), so the Admin form can mark each field. */
export function policyFieldErrors(issues: readonly ZodIssue[], prefix: string): PolicyFieldError[] {
  const seen = new Set<string>();
  const errors: PolicyFieldError[] = [];
  for (const issue of issues) {
    const path = [prefix, ...issue.path.map(String)].filter(Boolean).join(".");
    if (seen.has(path)) continue;
    seen.add(path);
    errors.push({ path, message: issueMessage(issue) });
  }
  return errors;
}

/** "events.spiritWeek.days.2.theme" → "Spirit Week theme (row 3)". Unknown paths have no label. */
export function policyFieldLabel(path: string): string | null {
  const parts = path.split(".");
  const rows = parts.filter((part) => /^\d+$/.test(part)).map((part) => Number(part) + 1);
  const label = POLICY_FIELD_LABELS[parts.filter((part) => !/^\d+$/.test(part)).join(".")];
  if (!label) return null;
  return rows.length > 0 ? `${label} (row ${rows[rows.length - 1]})` : label;
}

/** The first error as one line for a toast or the API's message: "Late penalty: must be 100 or less." */
export function policyErrorSummary(errors: readonly PolicyFieldError[], fallback: string): string {
  const first = errors[0];
  if (!first) return fallback;
  const label = policyFieldLabel(first.path);
  if (!label) return first.message;
  return `${label}: ${first.message.charAt(0).toLowerCase()}${first.message.slice(1)}`;
}
