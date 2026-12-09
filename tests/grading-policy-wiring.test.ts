import { describe, expect, it } from "vitest";
import { latePolicyHint, latePolicyShort } from "@/app/(app)/grade-editor/grade-editor-types";
import {
  GRADE_WEIGHTS,
  gradeWeights,
  MAX_FINAL_CUT_POINTS,
  MAX_PORTFOLIO_POINTS,
  participationPointsForDate,
  participationPointsPerWeek,
  weightedGradePercentage,
  type GradeInput
} from "@/src/lib/grading";
import { requiredExecutiveSignoffs } from "@/src/lib/package-approval";
import { calculateLatePenalty, isExtensionGranted } from "@/src/lib/package-extensions";
import { capAwardedForRevision, secondRevisionCapPoints } from "@/src/lib/package-revisions";
import { MAX_CHECK_IN_POINTS_PER_CYCLE, maxCheckInPointsPerCycle, POINTS_PER_CHECK_IN } from "@/src/lib/package-stages";
import { DEFAULT_GRADING_POLICY, type GradingPolicy } from "@/src/lib/policy/grading-policy";

const D = DEFAULT_GRADING_POLICY;

function withPolicy(patch: {
  weights?: Partial<GradingPolicy["weights"]>;
  participation?: Partial<GradingPolicy["participation"]>;
  packages?: Partial<GradingPolicy["packages"]>;
  late?: Partial<GradingPolicy["late"]>;
  portfolioPoints?: number;
}): GradingPolicy {
  return {
    ...D,
    weights: { ...D.weights, ...patch.weights },
    participation: { ...D.participation, ...patch.participation },
    packages: { ...D.packages, ...patch.packages },
    late: { ...D.late, ...patch.late },
    portfolioPoints: patch.portfolioPoints ?? D.portfolioPoints
  };
}

const input: GradeInput = {
  finalCutPoints: [40, 45],
  checkInPoints: [20, 15],
  checkInPossible: [20, 20],
  livestreamPoints: 30,
  participationEarned: 180,
  participationPossible: 200,
  portfolioPoints: 90
};

describe("default grading policy keeps today's numbers", () => {
  it("keeps the 2026-27 constants", () => {
    expect(GRADE_WEIGHTS).toEqual({ packages: 0.55, participation: 0.35, portfolio: 0.1 });
    expect(MAX_FINAL_CUT_POINTS).toBe(50);
    expect(MAX_PORTFOLIO_POINTS).toBe(100);
    expect(POINTS_PER_CHECK_IN).toBe(5);
    expect(MAX_CHECK_IN_POINTS_PER_CYCLE).toBe(20);
    expect(participationPointsPerWeek()).toBe(50);
    expect(secondRevisionCapPoints()).toBe(37);
    expect(requiredExecutiveSignoffs(false)).toBe(2);
    expect(requiredExecutiveSignoffs(true)).toBe(3);
  });

  it("gives the same weighted grade with and without the explicit default policy", () => {
    expect(weightedGradePercentage(input, D)).toBe(weightedGradePercentage(input));
  });

  it("keeps the Grade Editor's late policy wording", () => {
    expect(latePolicyHint()).toBe(
      "Late: 20% off, 30% after 14 days. A second revision after a grade below 75% is capped at 37/50."
    );
    expect(latePolicyShort()).toBe("Late −20%, −30% after 14 days · 2nd revision under 75% capped at 37/50");
  });

  it("scores PA Mondays 10 and class days 20", () => {
    expect(participationPointsForDate(new Date("2026-10-05T12:00:00Z"))).toBe(10);
    expect(participationPointsForDate(new Date("2026-10-06T12:00:00Z"))).toBe(20);
  });

  it("deducts 20% late and 30% after 14 days", () => {
    const deadline = new Date("2026-10-01T12:00:00Z");
    expect(calculateLatePenalty(deadline, new Date("2026-10-03T12:00:00Z")).penaltyMultiplier).toBe(0.2);
    expect(calculateLatePenalty(deadline, new Date("2026-10-20T12:00:00Z")).penaltyMultiplier).toBe(0.3);
  });
});

describe("a changed grading policy changes the result", () => {
  it("re-weights the categories", () => {
    const policy = withPolicy({ weights: { packages: 40, participation: 40, portfolio: 20 } });
    expect(gradeWeights(policy)).toEqual({ packages: 0.4, participation: 0.4, portfolio: 0.2 });
    expect(weightedGradePercentage(input, policy)).not.toBe(weightedGradePercentage(input));
  });

  it("changes participation and check-in points", () => {
    const policy = withPolicy({ participation: { paPoints: 5, classPoints: 15 }, packages: { checkInPoints: 10 } });
    expect(participationPointsForDate(new Date("2026-10-05T12:00:00Z"), null, policy)).toBe(5);
    expect(participationPointsForDate(new Date("2026-10-06T12:00:00Z"), null, policy)).toBe(15);
    expect(participationPointsPerWeek(policy)).toBe(35);
    expect(maxCheckInPointsPerCycle(policy)).toBe(40);
  });

  it("changes the late penalty", () => {
    const late = withPolicy({ late: { latePenaltyPercent: 10, severePenaltyPercent: 50, severeAfterDays: 7 } }).late;
    const deadline = new Date("2026-10-01T12:00:00Z");
    expect(calculateLatePenalty(deadline, new Date("2026-10-03T12:00:00Z"), null, late).penaltyMultiplier).toBe(0.1);
    expect(calculateLatePenalty(deadline, new Date("2026-10-10T12:00:00Z"), null, late).penaltyMultiplier).toBe(0.5);
  });

  it("changes the revision cap and final cut points", () => {
    const policy = withPolicy({ packages: { revisionCapPercent: 80, finalCutPoints: 100 } });
    expect(secondRevisionCapPoints(policy)).toBe(80);
    expect(capAwardedForRevision(95, 2, policy)).toBe(80);
    expect(capAwardedForRevision(95, 2)).toBe(37);
    expect(latePolicyShort(policy)).toContain("capped at 80/100");
  });

  it("changes sign-offs and extension approvals", () => {
    expect(requiredExecutiveSignoffs(false, { execSignoffs: 1, controversialSignoffs: 4 })).toBe(1);
    expect(requiredExecutiveSignoffs(true, { execSignoffs: 1, controversialSignoffs: 4 })).toBe(4);
    const oneApproval = { approvals: [{ userId: "abby", approved: true }] };
    expect(isExtensionGranted(oneApproval)).toBe(false);
    expect(isExtensionGranted(oneApproval, 1)).toBe(true);
  });
});
