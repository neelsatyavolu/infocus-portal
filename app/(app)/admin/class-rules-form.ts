import type { ZodIssue } from "zod";
import { DEFAULT_GRADING_POLICY, gradingPolicySchema, type GradingPolicy } from "@/src/lib/policy/grading-policy";
import { POLICY_FIELD_LABELS, policyFieldErrors, type PolicyFieldError } from "@/src/lib/policy/policy-errors";

/**
 * Admin → Class rules, the pure half: which number fields each grading group has, how a typed
 * draft becomes a grading policy, and the errors to show beside each field. Pure, so it is tested
 * without a browser.
 */

export type RuleUnit = "percent" | "points" | "days" | "hours" | "approvals" | "packages" | "people" | "minutes";

const UNIT_WORDS: Record<Exclude<RuleUnit, "percent">, [string, string]> = {
  points: ["point", "points"],
  days: ["day", "days"],
  hours: ["hour", "hours"],
  approvals: ["approval", "approvals"],
  packages: ["package", "packages"],
  people: ["person", "people"],
  minutes: ["minute", "minutes"]
};

/** 55 + percent → "55%"; 1 + points → "1 point"; 8 + hours → "8 hours". */
export function formatAmount(value: number, unit: RuleUnit) {
  if (unit === "percent") return `${value}%`;
  const [one, many] = UNIT_WORDS[unit];
  return `${value} ${value === 1 ? one : many}`;
}

/** The word after the input box ("%", "points"). */
export function unitSuffix(unit: RuleUnit) {
  return unit === "percent" ? "%" : UNIT_WORDS[unit][1];
}

export type NumberRule = {
  /** Path inside the grading policy ("late.latePenaltyPercent"). */
  path: string;
  /** What the rule controls, in one line. */
  description: string;
  unit: RuleUnit;
  /** Whole numbers only (the schema's int()). */
  integer: boolean;
};

export type GradingGroupId = "weights" | "participation" | "packages" | "late" | "livestream" | "portfolio";

export type GradingGroup = {
  id: GradingGroupId;
  title: string;
  description: string;
  rules: NumberRule[];
};

export const GRADING_GROUPS: readonly GradingGroup[] = [
  {
    id: "weights",
    title: "Grade weights",
    description: "How much each category counts toward a student's final grade. The three must add up to 100%.",
    rules: [
      { path: "weights.packages", unit: "percent", integer: false, description: "Final cuts, check-ins and livestream credit." },
      { path: "weights.participation", unit: "percent", integer: false, description: "Daily points for PA and class days." },
      { path: "weights.portfolio", unit: "percent", integer: false, description: "The end-of-semester portfolio." }
    ]
  },
  {
    id: "participation",
    title: "Participation points",
    description: "Points a student can earn each day. Show days (Wednesday, Friday) and holidays earn none.",
    rules: [
      { path: "participation.paPoints", unit: "points", integer: true, description: "A PA day (Monday)." },
      { path: "participation.classPoints", unit: "points", integer: true, description: "A class day (Tuesday, Thursday)." }
    ]
  },
  {
    id: "packages",
    title: "Packages",
    description: "How package work is graded and approved.",
    rules: [
      { path: "packages.finalCutPoints", unit: "points", integer: true, description: "What a final cut is graded out of." },
      {
        path: "packages.checkInPoints",
        unit: "points",
        integer: true,
        description: "Each on-time stage check-in (pitch, proof of contact, a-roll/b-roll, initial cut)."
      },
      {
        path: "packages.associateRequired.s1",
        unit: "packages",
        integer: true,
        description:
          "Packages an associate producer makes in semester 1. Reporters make one package per cycle; set cycles per semester under Package Cycles."
      },
      {
        path: "packages.associateRequired.s2",
        unit: "packages",
        integer: true,
        description: "Packages an associate producer makes in semester 2."
      },
      {
        path: "packages.revisionCapPercent",
        unit: "percent",
        integer: true,
        description:
          "A member who scores below this on a graded final cut can turn in one second revision, which can't score above this line."
      },
      {
        path: "packages.execSignoffs",
        unit: "approvals",
        integer: true,
        description: "Different executive producers who must approve a package at the exec stage."
      },
      {
        path: "packages.controversialSignoffs",
        unit: "approvals",
        integer: true,
        description: "The same, for a package marked controversial."
      }
    ]
  },
  {
    id: "late",
    title: "Late work and extensions",
    description: "What happens when a final cut is turned in after its deadline, and how extensions are approved.",
    rules: [
      {
        path: "late.extensionApprovals",
        unit: "approvals",
        integer: true,
        description: "Different producers who must approve an extension request. One denial blocks it."
      },
      { path: "late.latePenaltyPercent", unit: "percent", integer: false, description: "Taken off a final cut turned in late." },
      {
        path: "late.severePenaltyPercent",
        unit: "percent",
        integer: false,
        description: "Taken off instead once it is more than the days below late."
      },
      { path: "late.severeAfterDays", unit: "days", integer: true, description: "When the bigger penalty starts." }
    ]
  },
  {
    id: "livestream",
    title: "Livestream",
    description: "Livestream credit counts in the packages category, once a semester.",
    rules: [
      { path: "livestream.requiredHours", unit: "hours", integer: false, description: "Hours of livestream work a semester for full credit." },
      { path: "livestream.pointsPerHour", unit: "points", integer: false, description: "Points for each hour worked." },
      {
        path: "livestream.capacity",
        unit: "people",
        integer: true,
        description: "How many people a new livestream takes by default. Each livestream can still change it."
      }
    ]
  },
  {
    id: "portfolio",
    title: "Portfolio",
    description: "The final portfolio, graded once a semester.",
    rules: [{ path: "portfolioPoints", unit: "points", integer: true, description: "What the portfolio is graded out of." }]
  }
];

/** The plain label for a grading path ("late.latePenaltyPercent" → "Late penalty"). */
export function gradingLabel(path: string) {
  return POLICY_FIELD_LABELS[`grading.${path}`] ?? path;
}

export function readPath(source: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>(
    (value, key) => (value && typeof value === "object" ? (value as Record<string, unknown>)[key] : undefined),
    source
  );
}

/** A copy of `source` with `path` set to `value`; nothing is changed in place. */
export function writePath<T>(source: T, path: string, value: unknown): T {
  const [head, ...rest] = path.split(".");
  const current = (source ?? {}) as Record<string, unknown>;
  return {
    ...current,
    [head]: rest.length === 0 ? value : writePath(current[head], rest.join("."), value)
  } as T;
}

/** Typed text per field path, so a half-typed or empty box stays as the person left it. */
export type NumberDraft = Readonly<Record<string, string>>;

export function draftFrom(policy: GradingPolicy, group: GradingGroup): NumberDraft {
  return Object.fromEntries(group.rules.map((rule) => [rule.path, String(readPath(policy, rule.path) ?? "")]));
}

export function draftKey(draft: NumberDraft) {
  return Object.keys(draft)
    .sort()
    .map((key) => `${key}=${draft[key]}`)
    .join("|");
}

/** "" or "abc" → NaN, so the schema says "Enter a number." instead of saving 0. */
function toNumber(text: string) {
  return text.trim() === "" ? Number.NaN : Number(text);
}

/** The saved policy with this group's typed values in place. */
export function applyDraft(policy: GradingPolicy, draft: NumberDraft): GradingPolicy {
  return Object.entries(draft).reduce((next, [path, text]) => writePath(next, path, toNumber(text)), policy);
}

/** Field path (inside grading) → message, and a group-level message (the 100% total). */
export type GroupErrors = { fields: Readonly<Record<string, string>>; group: string | null };

/** Maps errors from the schema or the API to this group's fields. */
export function groupErrors(errors: readonly PolicyFieldError[], group: GradingGroup): GroupErrors {
  const paths = new Set(group.rules.map((rule) => rule.path));
  const fields: Record<string, string> = {};
  let groupMessage: string | null = null;
  for (const error of errors) {
    const path = error.path.replace(/^grading\.?/, "");
    if (paths.has(path)) fields[path] ??= error.message;
    // The weights' 100% check is a refine on the whole policy, so it has no field path.
    else if (path === "" && group.id === "weights") groupMessage ??= error.message;
  }
  return { fields, group: groupMessage };
}

/** Checks the draft against the same schema the API uses. */
export function validateDraft(policy: GradingPolicy, draft: NumberDraft, group: GradingGroup): GroupErrors {
  const parsed = gradingPolicySchema.safeParse(applyDraft(policy, draft));
  if (parsed.success) return { fields: {}, group: null };
  return groupErrors(policyFieldErrors(parsed.error.issues as ZodIssue[], "grading"), group);
}

export function hasErrors(errors: GroupErrors) {
  return errors.group !== null || Object.keys(errors.fields).length > 0;
}

/** The three weights typed so far, or null while one isn't a number. */
export function weightsTotal(draft: NumberDraft): number | null {
  const values = ["weights.packages", "weights.participation", "weights.portfolio"].map((path) => toNumber(draft[path] ?? ""));
  if (values.some((value) => !Number.isFinite(value))) return null;
  return Math.round(values.reduce((sum, value) => sum + value, 0) * 100) / 100;
}

/** Full livestream credit (hours × points per hour), or null while either isn't a number. */
export function livestreamMax(draft: NumberDraft): number | null {
  const hours = toNumber(draft["livestream.requiredHours"] ?? "");
  const perHour = toNumber(draft["livestream.pointsPerHour"] ?? "");
  if (!Number.isFinite(hours) || !Number.isFinite(perHour)) return null;
  return Math.round(hours * perHour * 100) / 100;
}

/** "2026–27 default: 55%." */
export function defaultText(rule: NumberRule) {
  return `2026–27 default: ${formatAmount(Number(readPath(DEFAULT_GRADING_POLICY, rule.path)), rule.unit)}.`;
}
