import type { GradeScoreState } from "@prisma/client";
import { maxCheckInPointsPerCycle, type CheckInScores } from "@/src/lib/package-stages";
import { secondRevisionCapPoints } from "@/src/lib/package-revisions";
import { DEFAULT_GRADING_POLICY, type GradingPolicy } from "@/src/lib/policy/grading-policy";

/** Payload shapes for GET/POST /api/grades/admin, as the Grade Editor reads them. */

export type CycleTab = {
  cycleNumber: number;
  focus: string;
  finalCutDate: string | null;
};

export type CycleAverage = {
  cycleNumber: number;
  averageTotal: number | null;
  averagePercentage: number | null;
  publishedCount: number;
};

export type GradeRow = {
  finalCutState: GradeScoreState | null;
  /** Deadline passed with no approved Final Cut: counts as 0 until a score is entered. */
  finalCutMissing: boolean;
  checkInScores: CheckInScores;
  checkInOverrides: CheckInScores;
  userId: string;
  name: string | null;
  email: string | null;
  effortPoints: number | null;
  /**
   * The saved score after any late penalty (what the student gradebook counts), or null when
   * there is no saved score. Cleared on a local edit to the score or turned-in date until the save returns.
   */
  officialPoints: number | null;
  teamworkPoints: number | null;
  previousEffortPoints: number | null;
  previousTeamworkPoints: number | null;
  totalPoints: number | null;
  percentage: number | null;
  revised: boolean;
  revisedAt: string | null;
  feedback: string;
  turnedInDate: string | null;
  extensionDetails: {
    calculatedDays: number;
    exempt: boolean;
  };
  published: boolean;
  publishedAt: string | null;
  publicationHistory: Array<{
    eventType: "PUBLISHED" | "REVISED";
    occurredAt: string | null;
  }>;
};

export type AdminGradesPayload = {
  activeCycleNumber: number;
  cycles: CycleTab[];
  cycleAverages: CycleAverage[];
  activeCycleAverage: CycleAverage | null;
  rows: GradeRow[];
};

export type TotalsCycleEntry = {
  finalCutState: GradeScoreState | null;
  cycleNumber: number;
  totalPoints: number | null;
  /** totalPoints is the automatic 0 for a missed Final Cut, not an entered score. */
  missing: boolean;
  /** False when an executive left this cycle out of an associate producer's grade. */
  counted: boolean;
};

export type TotalsRow = {
  participationEarned: number;
  participationPossible: number;
  userId: string;
  name: string | null;
  email: string | null;
  notes: string;
  cycleTotals: TotalsCycleEntry[];
  checkInPoints: number | null;
  checkInPossible: number | null;
  livestreamPoints: number | null;
  livestreamHours: number;
  portfolioPoints: number | null;
  /** Associate producer: executives can pick which cycles count. */
  associate: boolean;
  /** The picked cycles (stored numbers), or null for the automatic best-N rule. */
  gradedCycles: number[] | null;
};

export type TotalsPayload = {
  cycles: CycleTab[];
  checkInPossible: number;
  totalsRows: TotalsRow[];
};

export type MissingStatus = "not_entered" | "unpublished";

export type MissingEntry = {
  cycleNumber: number;
  status: MissingStatus;
};

export type MissingPerson = {
  userId: string;
  name: string | null;
  email: string | null;
  missing: MissingEntry[];
};

export type MissingPayload = {
  cycles: { cycleNumber: number; focus: string }[];
  consideredCycleNumbers: number[];
  people: { userId: string; name: string | null; email: string | null }[];
  missingReport: MissingPerson[];
};

export type GradeMutationPayload = Pick<
  GradeRow,
  | "finalCutState"
  | "effortPoints"
  | "officialPoints"
  | "teamworkPoints"
  | "previousEffortPoints"
  | "previousTeamworkPoints"
  | "totalPoints"
  | "percentage"
  | "revised"
  | "revisedAt"
  | "feedback"
  | "turnedInDate"
  | "extensionDetails"
  | "published"
  | "publishedAt"
>;

export type ViewMode = "cycle" | "total" | "student" | "participation";
export type SortBy = "firstName" | "lastName";

/** Which rows of a cycle the table shows. */
export type CycleFilter = "all" | "to-publish" | "not-entered" | "missed" | "republish";

/** Defaults only; components read the configured values with useClassPolicy(). */
export const MAX_PACKAGE_PER_CYCLE = DEFAULT_GRADING_POLICY.packages.finalCutPoints;
export const MAX_CHECK_INS_PER_CYCLE = maxCheckInPointsPerCycle();
export const MAX_FEEDBACK_LENGTH = 2000;
export const MAX_NOTES_LENGTH = 5000;

export const CHECK_IN_LABELS = {
  pitching: "Pitching",
  proofOfContact: "PoC",
  aRollBRoll: "A-roll/B-roll",
  initialCut: "Initial Cut"
} as const;

export const CHECK_IN_SHORT_LABELS = {
  pitching: "Pitch",
  proofOfContact: "PoC",
  aRollBRoll: "A/B-roll",
  initialCut: "Initial"
} as const;

export const FINAL_CUT_REQUIRED_HINT = "Set this cycle's Final Cut date in Cycle Dates first";
export const PARTICIPATION_HINT =
  "Graded participation from weeks ending before this Monday, Pacific time. Ungraded days are excluded.";
export const SCORE_GRAMMAR_HINT = "Enter points, - for ungraded, or \\ for exempt";
/** The late and second-revision rules, shown in the legend and on the phone row sheet. */
export function latePolicyHint(policy: GradingPolicy = DEFAULT_GRADING_POLICY) {
  const { late, packages } = policy;
  return `Late: ${late.latePenaltyPercent}% off, ${late.severePenaltyPercent}% after ${late.severeAfterDays} days. A second revision after a grade below ${packages.revisionCapPercent}% is capped at ${secondRevisionCapPoints(policy)}/${packages.finalCutPoints}.`;
}

/** The same rules, shortened for the toolbar footer line. */
export function latePolicyShort(policy: GradingPolicy = DEFAULT_GRADING_POLICY) {
  const { late, packages } = policy;
  return `Late −${late.latePenaltyPercent}%, −${late.severePenaltyPercent}% after ${late.severeAfterDays} days · 2nd revision under ${packages.revisionCapPercent}% capped at ${secondRevisionCapPoints(policy)}/${packages.finalCutPoints}`;
}
