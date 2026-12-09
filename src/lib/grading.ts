import { DEFAULT_GRADING_POLICY, type GradingPolicy } from "@/src/lib/policy/grading-policy";
import { maxCheckInPointsPerCycle } from "@/src/lib/package-stages";
import {
  participationPointsForDate as scheduledParticipationPointsForDate,
  scheduleKindForDate,
  type ScheduleKind,
  type SchedulePolicy
} from "@/src/lib/school-schedule";

export type GradeWeights = { packages: number; participation: number; portfolio: number };

/**
 * Category weights as fractions (0–1), from the grading policy's percents. Execs set them in
 * Admin → Class rules; the 2026–27 default is 55% packages, check-ins and livestreams, 35%
 * classroom participation, 10% final portfolio.
 */
export function gradeWeights(policy: GradingPolicy = DEFAULT_GRADING_POLICY): GradeWeights {
  return {
    packages: policy.weights.packages / 100,
    participation: policy.weights.participation / 100,
    portfolio: policy.weights.portfolio / 100
  };
}

/** The default weights (0.55 / 0.35 / 0.10). Grade math takes the configured policy instead. */
export const GRADE_WEIGHTS: GradeWeights = gradeWeights();

/** Default points a final cut is graded out of; the configured value is `policy.packages.finalCutPoints`. */
export const MAX_FINAL_CUT_POINTS = DEFAULT_GRADING_POLICY.packages.finalCutPoints;
/** Full livestream credit is 8 hours/semester → 40 points (5 per hour). */
export const POINTS_PER_LIVESTREAM_HOUR = 5;
export const MAX_LIVESTREAM_POINTS = 40;
/** @deprecated Prefer hour-based credit via REQUIRED_LIVESTREAM_HOURS. */
export const POINTS_PER_LIVESTREAM = 20;
/** @deprecated Prefer hour-based credit (8 hours / semester). */
export const REQUIRED_LIVESTREAMS_PER_SEMESTER = 3;
/** Default points the portfolio is graded out of; the configured value is `policy.portfolioPoints`. */
export const MAX_PORTFOLIO_POINTS = DEFAULT_GRADING_POLICY.portfolioPoints;

/**
 * Participation schedule (2026–27 defaults):
 * Monday PA short period = 10; Tue/Thu class = 20 each; Wed/Fri shows none.
 * Holidays score 0. Nothing before the school year's first participation day (2026–27: Aug 18).
 * Which days count is in `src/lib/school-schedule.ts`; the points come from the grading policy.
 */
export {
  FIRST_PARTICIPATION_DATE,
  PARTICIPATION_POINTS_MONDAY,
  PARTICIPATION_POINTS_BLOCK_DAY,
  PARTICIPATION_POINTS_PA,
  PARTICIPATION_POINTS_SHOW,
  PARTICIPATION_POINTS_PER_WEEK,
  sumParticipationMax
} from "@/src/lib/school-schedule";

/**
 * Participation points possible on a date: the policy's PA points on a PA day, its class points
 * on a Tuesday/Thursday class day, 0 on every day the schedule does not score. `schedule` (the
 * ClassPolicy) sets each school year's first show and first participation day.
 */
export function participationPointsForDate(
  date: Date,
  overrides?: ReadonlyMap<string, ScheduleKind> | null,
  policy: GradingPolicy = DEFAULT_GRADING_POLICY,
  schedule?: SchedulePolicy
) {
  if (scheduledParticipationPointsForDate(date, overrides, schedule) <= 0) {
    return 0;
  }
  return scheduleKindForDate(date, overrides, schedule) === "PA"
    ? policy.participation.paPoints
    : policy.participation.classPoints;
}

/** Mon–Fri max for a week starting at UTC Monday midnight. Holidays / pre-term days count as 0. */
export function participationPointsForWeek(
  weekStart: Date,
  overrides?: ReadonlyMap<string, ScheduleKind> | null,
  policy: GradingPolicy = DEFAULT_GRADING_POLICY,
  schedule?: SchedulePolicy
) {
  let total = 0;
  for (let offset = 0; offset < 5; offset += 1) {
    total += participationPointsForDate(new Date(weekStart.getTime() + offset * 24 * 60 * 60 * 1000), overrides, policy, schedule);
  }
  return total;
}

/** A normal week's participation points: one PA day and two class days (50 by default). */
export function participationPointsPerWeek(policy: GradingPolicy = DEFAULT_GRADING_POLICY) {
  return policy.participation.paPoints + 2 * policy.participation.classPoints;
}

export type CategoryScore = {
  earned: number;
  possible: number;
};

/**
 * Anything not yet gradeable is `null` and is excluded from BOTH sides of the
 * ratio. A `0` means graded and earned nothing. Conflating the two punishes
 * students for cycles that have not happened or work producers have not marked.
 */
export type GradeInput = {
  /** Per cycle. Null until that cycle's final cut has been graded. */
  finalCutPoints: Array<number | null>;
  /** Per cycle. Null until at least one check-in deadline has passed. */
  checkInPoints: Array<number | null>;
  /**
   * Per cycle. 5 × released check-in stages. When omitted, each graded cycle
   * still counts as 20 so existing callers stay 20-point cycles.
   */
  checkInPossible?: Array<number | null>;
  /** Null until livestream credit is tracked. */
  livestreamPoints: number | null;
  participationEarned: number;
  participationPossible: number;
  /** Null until the final portfolio has actually been graded. */
  portfolioPoints: number | null;
};

function sum(values: number[]) {
  return values.reduce((total, value) => total + value, 0);
}

function graded(values: Array<number | null>) {
  return values.filter((value): value is number => value !== null);
}

function ratio(score: CategoryScore) {
  if (score.possible <= 0) {
    return 0;
  }

  return score.earned / score.possible;
}

export function packageCategoryScore(input: GradeInput, policy: GradingPolicy = DEFAULT_GRADING_POLICY): CategoryScore {
  // Each component contributes to the denominator only once it is gradeable, so
  // an ungraded cycle or untracked livestream credit is not a silent zero.
  const finalCuts = graded(input.finalCutPoints);
  const checkIns = graded(input.checkInPoints);
  const checkInPossible = input.checkInPoints.reduce<number>((total, earned, index) => {
    if (earned === null) {
      return total;
    }
    return total + (input.checkInPossible?.[index] ?? maxCheckInPointsPerCycle(policy));
  }, 0);

  return {
    earned: sum(finalCuts) + sum(checkIns) + (input.livestreamPoints ?? 0),
    possible:
      finalCuts.length * policy.packages.finalCutPoints +
      checkInPossible +
      (input.livestreamPoints === null ? 0 : policy.livestream.requiredHours * policy.livestream.pointsPerHour)
  };
}

export function participationCategoryScore(input: GradeInput): CategoryScore {
  return {
    earned: input.participationEarned,
    possible: input.participationPossible
  };
}

/**
 * An unmarked portfolio counts as full credit (100/100 by default) until a grader saves a
 * score in the Grade Editor.
 */
export function portfolioCategoryScore(input: GradeInput, policy: GradingPolicy = DEFAULT_GRADING_POLICY): CategoryScore {
  return {
    earned: input.portfolioPoints ?? policy.portfolioPoints,
    possible: policy.portfolioPoints
  };
}

/**
 * Weighted percentage from the three category scores. A category with nothing
 * gradeable yet (possible = 0) is dropped and the remaining weights are
 * renormalised. Null when no category has anything gradeable.
 */
export function weightedCategoryPercentage(
  scores: {
    packages: CategoryScore;
    participation: CategoryScore;
    portfolio: CategoryScore;
  },
  policy: GradingPolicy = DEFAULT_GRADING_POLICY
) {
  const weights = gradeWeights(policy);
  const categories: Array<{ weight: number; score: CategoryScore }> = [
    { weight: weights.packages, score: scores.packages },
    { weight: weights.participation, score: scores.participation },
    { weight: weights.portfolio, score: scores.portfolio }
  ];

  const active = categories.filter((category) => category.score.possible > 0);
  if (active.length === 0) {
    return null;
  }

  const totalWeight = active.reduce((total, category) => total + category.weight, 0);
  const weighted = active.reduce(
    (total, category) => total + category.weight * ratio(category.score),
    0
  );

  return Number(((weighted / totalWeight) * 100).toFixed(1));
}

/**
 * Weighted percentage across the three categories. An unmarked portfolio counts
 * as 100; with nothing else gradeable there is no grade (0, see hasGradeableWork).
 */
export function weightedGradePercentage(input: GradeInput, policy: GradingPolicy = DEFAULT_GRADING_POLICY) {
  if (!hasGradeableWork(input, policy)) return 0;
  return (
    weightedCategoryPercentage(
      {
        packages: packageCategoryScore(input, policy),
        participation: participationCategoryScore(input),
        portfolio: portfolioCategoryScore(input, policy)
      },
      policy
    ) ?? 0
  );
}

/**
 * Whether any category has something gradeable. A student with nothing marked
 * yet has no grade at all -- reporting 0% (and therefore an F) would be wrong.
 */
export function hasGradeableWork(input: GradeInput, policy: GradingPolicy = DEFAULT_GRADING_POLICY) {
  return (
    packageCategoryScore(input, policy).possible > 0 ||
    participationCategoryScore(input).possible > 0 ||
    input.portfolioPoints !== null
  );
}

export function letterGrade(percentage: number) {
  if (percentage >= 90) return "A";
  if (percentage >= 80) return "B";
  if (percentage >= 70) return "C";
  if (percentage >= 60) return "D";
  return "F";
}
