import { DEFAULT_GRADING_POLICY, type GradingPolicy } from "@/src/lib/policy/grading-policy";
import type { CycleTab, TotalsRow } from "./grade-editor-types";
import { adjustmentsFromTotalsRow, creditPoints, letterGrade, totalsRowSummary } from "./grade-editor-utils";

/** Grade Editor → Grade stats: class-wide numbers from the official totals (temporary edits left out). */

export type SpreadStats = { count: number; average: number | null; median: number | null; high: number | null; low: number | null };
export type LetterCount = { letter: "A" | "B" | "C" | "D" | "F"; count: number };
export type CategoryAverage = { label: string; average: number | null; count: number };
export type CycleStatsRow = {
  cycleNumber: number;
  focus: string;
  scoredCount: number;
  missedCount: number;
  averagePoints: number | null;
  averagePercent: number | null;
};
export type StudentPercent = { userId: string; name: string; percent: number };

export type ClassGradeStats = {
  reporterCount: number;
  total: SpreadStats;
  letters: LetterCount[];
  categories: CategoryAverage[];
  cycles: CycleStatsRow[];
  /** Below the policy's lowest passing letter cut (70%), lowest first. */
  belowC: StudentPercent[];
  /** Highest total grades, best first. */
  top: StudentPercent[];
};

const LETTERS: LetterCount["letter"][] = ["A", "B", "C", "D", "F"];
const AT_RISK_PERCENT = 70;
const TOP_COUNT = 5;

function mean(values: number[]) {
  return values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length;
}

function median(values: number[]) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle];
}

export function spread(values: number[]): SpreadStats {
  return {
    count: values.length,
    average: mean(values),
    median: median(values),
    high: values.length ? Math.max(...values) : null,
    low: values.length ? Math.min(...values) : null
  };
}

function percentOf(earned: number, possible: number) {
  return possible > 0 ? (earned / possible) * 100 : null;
}

function categoryAverage(label: string, percents: Array<number | null>): CategoryAverage {
  const values = percents.filter((value): value is number => value !== null);
  return { label, average: mean(values), count: values.length };
}

function displayName(row: TotalsRow) {
  return row.name?.trim() || row.email || "Unnamed user";
}

export function classGradeStats(
  rows: readonly TotalsRow[],
  cycles: readonly CycleTab[],
  checkInPossible: number,
  policy: GradingPolicy = DEFAULT_GRADING_POLICY
): ClassGradeStats {
  const finalCutPoints = policy.packages.finalCutPoints;
  const livestreamMax = policy.livestream.requiredHours * policy.livestream.pointsPerHour;

  const graded = rows.map((row) => {
    const adjustments = adjustmentsFromTotalsRow(row);
    const summary = totalsRowSummary(row, adjustments, checkInPossible, cycles.length, policy);
    return { row, adjustments, summary };
  });

  const withTotal = graded
    .filter((entry) => entry.summary.totalPct !== null)
    .map((entry) => ({ userId: entry.row.userId, name: displayName(entry.row), percent: entry.summary.totalPct as number }));
  const totals = withTotal.map((entry) => entry.percent);

  const letters = LETTERS.map((letter) => ({ letter, count: totals.filter((value) => letterGrade(value) === letter).length }));

  const categories = [
    categoryAverage("Final Cuts", graded.map(({ summary }) => percentOf(summary.packages.earned, summary.packages.possible))),
    categoryAverage(
      "Check-ins",
      graded.map(({ adjustments, summary }) => {
        const credit = creditPoints(adjustments.checkIns, summary.checkInMax);
        return credit ? percentOf(credit.earned, credit.possible) : null;
      })
    ),
    categoryAverage(
      "Livestream",
      graded.map(({ row }) => (row.livestreamPoints === null ? null : percentOf(row.livestreamPoints, livestreamMax)))
    ),
    categoryAverage("Participation", graded.map(({ row }) => percentOf(row.participationEarned, row.participationPossible)))
  ];

  const cycleRows = cycles.map((cycle) => {
    const entries = rows.flatMap((row) => row.cycleTotals.filter((entry) => entry.cycleNumber === cycle.cycleNumber && entry.counted));
    const scored = entries.filter((entry) => entry.totalPoints !== null).map((entry) => entry.totalPoints as number);
    const averagePoints = mean(scored);
    return {
      cycleNumber: cycle.cycleNumber,
      focus: cycle.focus,
      scoredCount: scored.length,
      missedCount: entries.filter((entry) => entry.missing).length,
      averagePoints,
      averagePercent: averagePoints === null ? null : percentOf(averagePoints, finalCutPoints)
    };
  });

  const byPercent = [...withTotal].sort((a, b) => a.percent - b.percent);

  return {
    reporterCount: rows.length,
    total: spread(totals),
    letters,
    categories,
    cycles: cycleRows,
    belowC: byPercent.filter((entry) => entry.percent < AT_RISK_PERCENT),
    top: [...byPercent].reverse().slice(0, TOP_COUNT)
  };
}
