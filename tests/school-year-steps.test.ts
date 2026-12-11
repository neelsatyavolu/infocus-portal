import { describe, expect, it } from "vitest";
import { GRADING_GROUPS } from "@/app/(app)/admin/class-rules-form";
import {
  SCHOOL_YEAR_STEPS,
  SCHOOL_YEAR_STEP_COUNT,
  clampStepIndex,
  schoolYearChapters,
  stepIndexForSection
} from "@/app/(app)/admin/school-year-steps";

describe("guided school year setup steps", () => {
  it("opens the step that holds a section link", () => {
    expect(stepIndexForSection("package-cycles")).toBe(0);
    expect(SCHOOL_YEAR_STEPS[stepIndexForSection("#configuration") ?? -1]?.key).toBe("class-period");
    expect(SCHOOL_YEAR_STEPS[stepIndexForSection("class-rules") ?? -1]?.key).toBe("grade-weights");
    expect(stepIndexForSection("backups")).toBeNull();
  });

  it("keeps a remembered step in range", () => {
    expect(clampStepIndex(-3)).toBe(0);
    expect(clampStepIndex(2.7)).toBe(2);
    expect(clampStepIndex(99)).toBe(SCHOOL_YEAR_STEP_COUNT - 1);
    expect(clampStepIndex(Number.NaN)).toBe(0);
  });

  it("groups steps into chapters in order, each step once", () => {
    const chapters = schoolYearChapters();
    expect(chapters.map((chapter) => chapter.chapter)).toEqual(["Cycles", "Calendar", "Grading", "Meetings and events"]);
    expect(chapters.flatMap((chapter) => chapter.steps)).toEqual(SCHOOL_YEAR_STEPS.map((_, index) => index));
  });

  it("has unique step keys and a known grading box count", () => {
    expect(new Set(SCHOOL_YEAR_STEPS.map((step) => step.key)).size).toBe(SCHOOL_YEAR_STEP_COUNT);
    // The three grading steps show two boxes each; a new grading group needs a step.
    expect(GRADING_GROUPS.map((group) => group.id)).toEqual([
      "weights",
      "participation",
      "packages",
      "late",
      "livestream",
      "portfolio"
    ]);
  });
});
