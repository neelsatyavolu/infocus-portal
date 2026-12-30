import { describe, expect, it } from "vitest";
import {
  GRADING_GROUPS,
  applyDraft,
  defaultText,
  draftFrom,
  formatAmount,
  groupErrors,
  livestreamMax,
  validateDraft,
  weightsTotal,
  writePath
} from "@/app/(app)/admin/class-rules-form";
import { DEFAULT_GRADING_POLICY } from "@/src/lib/policy/grading-policy";
import { POLICY_FIELD_LABELS, issueMessage, policyErrorSummary, policyFieldLabel } from "@/src/lib/policy/policy-errors";

const group = (id: string) => GRADING_GROUPS.find((entry) => entry.id === id)!;

describe("class rules form", () => {
  it("covers every grading number with a label", () => {
    const paths = GRADING_GROUPS.flatMap((entry) => entry.rules.map((rule) => rule.path));
    expect(new Set(paths).size).toBe(paths.length);
    for (const path of paths) expect(POLICY_FIELD_LABELS[`grading.${path}`]).toBeTruthy();
    expect(paths).toHaveLength(20);
  });

  it("formats amounts with units", () => {
    expect(formatAmount(55, "percent")).toBe("55%");
    expect(formatAmount(1, "points")).toBe("1 point");
    expect(formatAmount(4, "people")).toBe("4 people");
    expect(defaultText(group("late").rules[3])).toBe("2026–27 default: 14 days.");
  });

  it("writes paths without changing the original", () => {
    const next = writePath(DEFAULT_GRADING_POLICY, "packages.associateRequired.s2", 4);
    expect(next.packages.associateRequired).toEqual({ s1: 2, s2: 4 });
    expect(DEFAULT_GRADING_POLICY.packages.associateRequired.s2).toBe(3);
  });

  it("applies a typed draft and keeps other groups as saved", () => {
    const draft = { ...draftFrom(DEFAULT_GRADING_POLICY, group("livestream")), "livestream.requiredHours": "10" };
    const next = applyDraft(DEFAULT_GRADING_POLICY, draft);
    expect(next.livestream.requiredHours).toBe(10);
    expect(next.weights).toEqual(DEFAULT_GRADING_POLICY.weights);
    expect(livestreamMax(draft)).toBe(50);
    expect(livestreamMax({ ...draft, "livestream.pointsPerHour": "" })).toBeNull();
  });

  it("checks the 100% total and each field", () => {
    const weights = group("weights");
    const draft = { "weights.packages": "50", "weights.participation": "35", "weights.portfolio": "10" };
    expect(weightsTotal(draft)).toBe(95);
    expect(validateDraft(DEFAULT_GRADING_POLICY, draft, weights)).toEqual({
      fields: {},
      group: "Grade weights must add up to 100%."
    });
    expect(weightsTotal({ ...draft, "weights.portfolio": "" })).toBeNull();

    const late = group("late");
    const errors = validateDraft(
      DEFAULT_GRADING_POLICY,
      { ...draftFrom(DEFAULT_GRADING_POLICY, late), "late.severeAfterDays": "2.5", "late.latePenaltyPercent": "" },
      late
    );
    expect(errors.fields).toEqual({ "late.severeAfterDays": "Use a whole number.", "late.latePenaltyPercent": "Enter a number." });
    expect(validateDraft(DEFAULT_GRADING_POLICY, draftFrom(DEFAULT_GRADING_POLICY, late), late)).toEqual({ fields: {}, group: null });
  });

  it("maps API errors to the group's own fields only", () => {
    const errors = groupErrors(
      [
        { path: "grading.portfolioPoints", message: "Must be 1 or more." },
        { path: "grading.late.latePenaltyPercent", message: "Must be 100 or less." }
      ],
      group("portfolio")
    );
    expect(errors).toEqual({ fields: { portfolioPoints: "Must be 1 or more." }, group: null });
  });
});

describe("policy errors", () => {
  it("words zod issues for people", () => {
    expect(issueMessage({ code: "too_big", maximum: 100, inclusive: true, origin: "number", path: [], message: "" })).toBe(
      "Must be 100 or less."
    );
    expect(issueMessage({ code: "too_small", minimum: 1, inclusive: true, origin: "array", path: [], message: "" })).toBe(
      "Add at least 1 item."
    );
    expect(issueMessage({ code: "custom", path: [], message: "Grade weights must add up to 100%." })).toBe(
      "Grade weights must add up to 100%."
    );
  });

  it("labels rows and summarizes the first error", () => {
    expect(policyFieldLabel("events.spiritWeek.days.2.theme")).toBe("Spirit Week theme (row 3)");
    expect(policyFieldLabel("grading.nope")).toBeNull();
    expect(policyErrorSummary([{ path: "meetings.time", message: "Fill this in." }], "x")).toBe("Start time: fill this in.");
    expect(policyErrorSummary([], "Check the values.")).toBe("Check the values.");
  });
});
