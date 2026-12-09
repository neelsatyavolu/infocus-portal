import type { GradeScoreState } from "@prisma/client";
import { weightedCategoryPercentage } from "@/src/lib/grading";
import { CHECK_IN_STAGES, type CheckInScores } from "@/src/lib/package-stages";
import { DEFAULT_GRADING_POLICY, type GradingPolicy } from "@/src/lib/policy/grading-policy";

export type PointsSummary = { earned: number; possible: number };

/**
 * One cycle's check-in total as the Grade Editor shows it: released stages only,
 * the policy's check-in points (5 by default) possible per numeric stage. Ungraded and exempt
 * stages count toward neither.
 */
export function cycleCheckInSummary(
  scores: CheckInScores,
  policy: GradingPolicy = DEFAULT_GRADING_POLICY
): PointsSummary & { released: number } {
  return CHECK_IN_STAGES.reduce(
    (summary, stage) => {
      const score = scores[stage];
      if (score === null) return summary;
      const released = summary.released + 1;
      if (typeof score !== "number") return { ...summary, released };
      return {
        earned: summary.earned + score,
        possible: summary.possible + policy.packages.checkInPoints,
        released
      };
    },
    { earned: 0, possible: 0, released: 0 }
  );
}

type PackageEntry = {
  cycleNumber: number;
  totalPoints: number | null;
  finalCutState: GradeScoreState | null;
  /** False when an executive left this cycle out of an associate's grade. */
  counted?: boolean;
};

function parseOverride(value: string | undefined, maxValue: number): number | null {
  if (value === undefined) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) return null;
  return Math.max(0, Math.min(maxValue, Math.round(parsed)));
}

/**
 * Package points across cycles on the Total Grade tab: official scores count,
 * and a typed temporary override fills in a cycle that has no official score.
 */
export function packageSubtotal(
  entries: readonly PackageEntry[],
  overrides: Record<number, string>,
  maxPerCycle: number
): PointsSummary {
  return entries.reduce<PointsSummary>(
    (summary, entry) => {
      if (entry.counted === false) return summary;
      const override = overrides[entry.cycleNumber];
      const points =
        override !== undefined
          ? parseOverride(override, maxPerCycle)
          : entry.totalPoints;
      if (points === null) return summary;
      return { earned: summary.earned + points, possible: summary.possible + maxPerCycle };
    },
    { earned: 0, possible: 0 }
  );
}

/** Earned and possible for one Total Grade credit; null when it is ungraded or exempt. */
type Credit = PointsSummary | null;

/**
 * The Total Grade tab's estimated grade, weighted like the student gradebook
 * (src/lib/grading.ts, the policy's weights): Packages = final cuts + check-ins due so far +
 * livestream + extra credit; Participation; Portfolio = the final, assumed full marks
 * until it is marked. Anything else not gradeable yet is left out of both sides. Null when nothing is gradeable.
 */
export function editorWeightedPercentage(
  input: {
    finalCuts: PointsSummary;
    checkIns: Credit;
    livestream: number | null;
    participation: PointsSummary;
    final: number | null;
    extra: Credit;
  },
  policy: GradingPolicy = DEFAULT_GRADING_POLICY
) {
  const credits = [input.checkIns, input.extra].filter((credit): credit is PointsSummary => credit !== null);
  const packages = {
    earned: input.finalCuts.earned + credits.reduce((total, credit) => total + credit.earned, 0) + (input.livestream ?? 0),
    possible:
      input.finalCuts.possible +
      credits.reduce((total, credit) => total + credit.possible, 0) +
      (input.livestream === null ? 0 : policy.livestream.requiredHours * policy.livestream.pointsPerHour)
  };
  // The assumed portfolio alone is not a grade.
  if (input.final === null && packages.possible === 0 && input.participation.possible === 0) return null;
  return weightedCategoryPercentage(
    {
      packages,
      participation: input.participation,
      portfolio: { earned: input.final ?? policy.portfolioPoints, possible: policy.portfolioPoints }
    },
    policy
  );
}
