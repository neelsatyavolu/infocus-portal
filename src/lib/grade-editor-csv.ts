import { gradeScoreLabel, numericGradeScore, parseGradeScore, type GradeScore } from "@/src/lib/grade-score";
import type { GradeScoreState } from "@prisma/client";
import { editorWeightedPercentage } from "@/src/lib/grade-editor-summary";
import { maxCheckInPointsPerCycle } from "@/src/lib/package-stages";
import { csvLine } from "@/src/lib/csv";
import { cycleNumberInSemester } from "@/src/lib/package-grades";
import { DEFAULT_GRADING_POLICY, type GradingPolicy } from "@/src/lib/policy/grading-policy";

export type TotalsAdjustments = {
  checkIns: GradeScore;
  livestream: GradeScore;
  final: GradeScore;
  extraPoints: GradeScore;
  extraMax: number;
  cycleOverrides: Record<number, string>;
  notes: string;
};

type CycleCsvRow = {
  finalCutState?: GradeScoreState | null;
  name: string | null;
  email: string | null;
  effortPoints: number | null;
  teamworkPoints: number | null;
  feedback: string;
  turnedInDate: string | null;
  published: boolean;
  revised: boolean;
};

type TotalCsvCycle = {
  cycleNumber: number;
};

type TotalCsvRow = {
  checkInPossible?: number | null;
  participationEarned: number;
  participationPossible: number;
  name: string | null;
  email: string | null;
  cycleTotals: Array<{
    cycleNumber: number;
    totalPoints: number | null;
    finalCutState?: GradeScoreState | null;
    counted?: boolean;
  }>;
  adjustments: TotalsAdjustments;
};

export function defaultTotalsAdjustments(): TotalsAdjustments {
  return {
    checkIns: null,
    livestream: null,
    final: null,
    extraPoints: 0,
    extraMax: 0,
    cycleOverrides: {},
    notes: ""
  };
}

function optionalScore(value: GradeScore) {
  return numericGradeScore(value) ?? 0;
}

function optionalMax(value: GradeScore, maxValue: number) {
  return typeof value === "number" ? maxValue : 0;
}

function letterGrade(percentage: number) {
  if (percentage >= 90) return "A";
  if (percentage >= 80) return "B";
  if (percentage >= 70) return "C";
  if (percentage >= 60) return "D";
  return "F";
}

function rowName(name: string | null) {
  return name?.trim() || "Unnamed user";
}

export function buildCycleGradesCsv({
  cycleNumber,
  rows,
  policy = DEFAULT_GRADING_POLICY
}: {
  cycleNumber: number;
  rows: CycleCsvRow[];
  policy?: GradingPolicy;
}) {
  const lines = [
    csvLine([
      "Cycle",
      "Name",
      "Email",
      "Final Cut Points",
      "Teamwork Points",
      "Total Points",
      "Percentage",
      "Turned In Date",
      "Published",
      "Revised",
      "Feedback"
    ])
  ];

  for (const row of rows) {
    const score = row.finalCutState ?? row.effortPoints;
    const total = numericGradeScore(score);
    lines.push(
      csvLine([
        cycleNumber,
        rowName(row.name),
        row.email,
        score === null ? null : gradeScoreLabel(score),
        row.teamworkPoints,
        total,
        total === null ? null : ((total / policy.packages.finalCutPoints) * 100).toFixed(1),
        row.turnedInDate,
        row.published ? "Yes" : "No",
        row.revised ? "Yes" : "No",
        row.feedback
      ])
    );
  }

  return lines.join("\n");
}

export function buildTotalGradesCsv({
  cycles,
  rows,
  checkInPossible,
  policy = DEFAULT_GRADING_POLICY
}: {
  cycles: TotalCsvCycle[];
  rows: TotalCsvRow[];
  checkInPossible?: number;
  policy?: GradingPolicy;
}) {
  const finalCutMax = policy.packages.finalCutPoints;
  const livestreamMax = policy.livestream.requiredHours * policy.livestream.pointsPerHour;
  const finalMax = policy.portfolioPoints;
  const checkInMax =
    checkInPossible && checkInPossible > 0
      ? checkInPossible
      : cycles.length * maxCheckInPointsPerCycle(policy);
  const lines = [
    csvLine([
      "Name",
      "Email",
      ...cycles.map((cycle) => `Cycle ${String(cycleNumberInSemester(cycle.cycleNumber)).padStart(2, "0")}`),
      "Check-Ins",
      "Livestream",
      "Participation",
      "Final",
      "Extra Points",
      "Extra Max",
      "Total Grade",
      "Total Max",
      "Percentage",
      "Letter Grade",
      "Notes"
    ])
  ];

  for (const row of rows) {
    let packageSum = 0;
    let packageMax = 0;
    const cycleValues = cycles.map((cycle) => {
      const entry = row.cycleTotals.find((item) => item.cycleNumber === cycle.cycleNumber);
      const override = row.adjustments.cycleOverrides[cycle.cycleNumber];
      const value = override !== undefined
        ? parseGradeScore(override, finalCutMax) ?? null
        : entry?.totalPoints ?? entry?.finalCutState ?? null;

      if (typeof value === "number" && entry?.counted !== false) {
        packageSum += value;
        packageMax += finalCutMax;
      }

      return value === null ? null : gradeScoreLabel(value);
    });

    const totalGrade =
      packageSum +
      optionalScore(row.adjustments.checkIns) +
      optionalScore(row.adjustments.livestream) +
      row.participationEarned +
      optionalScore(row.adjustments.final) +
      optionalScore(row.adjustments.extraPoints);
    const totalMax =
      packageMax +
      optionalMax(row.adjustments.checkIns, row.checkInPossible ?? checkInMax) +
      optionalMax(row.adjustments.livestream, livestreamMax) +
      row.participationPossible +
      optionalMax(row.adjustments.final, finalMax) +
      optionalMax(row.adjustments.extraPoints, row.adjustments.extraMax);
    // Weighted like the student gradebook; Total Grade / Total Max stay the plain point sums.
    const credit = (value: GradeScore, possible: number) => (typeof value === "number" ? { earned: value, possible } : null);
    const percentage = editorWeightedPercentage({
      finalCuts: { earned: packageSum, possible: packageMax },
      checkIns: credit(row.adjustments.checkIns, row.checkInPossible ?? checkInMax),
      livestream: numericGradeScore(row.adjustments.livestream),
      participation: { earned: row.participationEarned, possible: row.participationPossible },
      final: numericGradeScore(row.adjustments.final),
      extra: credit(row.adjustments.extraPoints, row.adjustments.extraMax)
    }, policy);

    lines.push(
      csvLine([
        rowName(row.name),
        row.email,
        ...cycleValues,
        row.adjustments.checkIns === null ? null : gradeScoreLabel(row.adjustments.checkIns),
        row.adjustments.livestream === null ? null : gradeScoreLabel(row.adjustments.livestream),
        `${row.participationEarned}/${row.participationPossible}`,
        row.adjustments.final === null ? null : gradeScoreLabel(row.adjustments.final),
        row.adjustments.extraPoints === null ? null : gradeScoreLabel(row.adjustments.extraPoints),
        row.adjustments.extraMax,
        totalGrade,
        totalMax,
        percentage === null ? null : percentage.toFixed(1),
        percentage === null ? null : letterGrade(percentage),
        row.adjustments.notes
      ])
    );
  }

  return lines.join("\n");
}
