import { buildCsv, type CsvValue } from "@/src/lib/csv";
import { gradeScoreLabel, type GradeScore } from "@/src/lib/grade-score";
import { cycleNumberInSemester } from "@/src/lib/package-grades";
import { CHECK_IN_STAGES, type CheckInScores, type CheckInStage } from "@/src/lib/package-stages";
import type { GradebookWeek } from "@/src/lib/student-gradebook";

/**
 * The full gradebook export: every graded student's gradebook, the same numbers they see on
 * /grades, with every cycle's final cut, each check-in and every day of participation. One
 * snapshot feeds both the detailed CSV and the offline backup grade viewer (HTML).
 */

export type GradeExportScore = { earned: number; possible: number };

export type GradeExportCycle = {
  cycleNumber: number;
  focus: string;
  /** A number, EXEMPT / UNGRADED, or null when not graded yet. */
  finalCut: GradeScore;
  /** Each check-in: points, EXEMPT / UNGRADED, or null when its deadline hasn't passed. */
  checkIns: CheckInScores;
  checkInEarned: number | null;
  checkInPossible: number | null;
};

export type GradeExportStudent = {
  userId: string;
  name: string;
  email: string | null;
  percentage: number | null;
  letter: string | null;
  packages: GradeExportScore;
  participation: GradeExportScore;
  portfolio: { points: number | null; max: number; feedback: string; link: string | null };
  livestream: { hours: number; requiredHours: number; points: number | null; managed: number | null };
  cycles: GradeExportCycle[];
  weeks: GradebookWeek[];
};

export type GradeExport = {
  generatedAt: string;
  semesterLabel: string;
  /** Category weights in percent (packages, participation, portfolio). */
  weights: { packages: number; participation: number; portfolio: number };
  finalCutPoints: number;
  checkInPoints: number;
  cycles: Array<{ cycleNumber: number; focus: string }>;
  students: GradeExportStudent[];
};

export function cycleLabel(cycleNumber: number) {
  return `Cycle ${cycleNumberInSemester(cycleNumber)}`;
}

/** Short names for the four check-ins, as the student gradebook tags them. */
export const CHECK_IN_LABELS: Record<CheckInStage, string> = {
  pitching: "Pitch",
  proofOfContact: "Brainstorm",
  aRollBRoll: "A/B-roll",
  initialCut: "Initial cut"
};

function scoreCell(value: GradeScore): CsvValue {
  if (value === null) return null;
  return typeof value === "number" ? value : gradeScoreLabel(value);
}

function percentOf(score: GradeExportScore) {
  return score.possible > 0 ? Number(((score.earned / score.possible) * 100).toFixed(1)) : null;
}

/** "9/8" from "2026-09-08". */
function shortDate(dateKey: string) {
  const [, month, day] = dateKey.split("-").map(Number);
  return `${month}/${day}`;
}

/** Class days (worth points) of the semester, in order, from any student's weeks. */
function classDays(students: GradeExportStudent[]) {
  const weeks = students[0]?.weeks ?? [];
  return weeks.map((week) => ({
    weekStart: week.weekStart,
    label: week.label,
    days: week.days.filter((day) => day.maxPoints > 0).map((day) => ({ date: day.date, weekday: day.weekday, kind: day.kind, maxPoints: day.maxPoints }))
  }));
}

/**
 * One row per student, columns grouped left to right: student, overall grade, each cycle (final
 * cut, then each check-in and the check-in total), livestream, participation totals, then every
 * week (each class day, then the week's total), portfolio, and the day-by-day participation notes.
 */
export function buildGradeExportCsv(data: GradeExport) {
  const weeks = classDays(data.students);
  const header: string[] = [
    "Name",
    "Email",
    "Grade %",
    "Letter",
    `Packages % (${data.weights.packages}% of grade)`,
    "Packages earned",
    "Packages possible",
    `Participation % (${data.weights.participation}% of grade)`,
    `Portfolio % (${data.weights.portfolio}% of grade)`
  ];
  for (const cycle of data.cycles) {
    const label = cycleLabel(cycle.cycleNumber);
    header.push(`${label} · Final cut (/${data.finalCutPoints})`);
    for (const stage of CHECK_IN_STAGES) {
      header.push(`${label} · Check-in: ${CHECK_IN_LABELS[stage]} (/${data.checkInPoints})`);
    }
    header.push(`${label} · Check-ins earned`, `${label} · Check-ins possible`);
  }
  header.push("Livestream hours", "Livestream hours required", "Livestream points", "Livestreams managed");
  header.push("Participation earned", "Participation possible");
  for (const week of weeks) {
    for (const day of week.days) {
      header.push(`Week of ${shortDate(week.weekStart)} · ${day.weekday} ${shortDate(day.date)}${day.kind === "PA" ? " PA" : ""} (/${day.maxPoints})`);
    }
    header.push(`Week of ${shortDate(week.weekStart)} · Total`);
  }
  header.push("Portfolio points", "Portfolio max", "Portfolio feedback", "Participation notes");

  const rows = data.students.map((student) => {
    const row: CsvValue[] = [
      student.name,
      student.email,
      student.percentage,
      student.letter,
      percentOf(student.packages),
      Number(student.packages.earned.toFixed(2)),
      Number(student.packages.possible.toFixed(2)),
      percentOf(student.participation),
      student.portfolio.points === null ? null : percentOf({ earned: student.portfolio.points, possible: student.portfolio.max })
    ];
    for (const cycle of data.cycles) {
      const entry = student.cycles.find((item) => item.cycleNumber === cycle.cycleNumber);
      row.push(scoreCell(entry?.finalCut ?? null));
      for (const stage of CHECK_IN_STAGES) row.push(scoreCell(entry?.checkIns[stage] ?? null));
      row.push(entry?.checkInEarned ?? null, entry?.checkInPossible ?? null);
    }
    row.push(student.livestream.hours, student.livestream.requiredHours, student.livestream.points, student.livestream.managed);
    row.push(student.participation.earned, student.participation.possible);
    const dayByDate = new Map(student.weeks.flatMap((week) => week.days).map((day) => [day.date, day]));
    const weekByStart = new Map(student.weeks.map((week) => [week.weekStart, week]));
    for (const week of weeks) {
      for (const day of week.days) row.push(dayByDate.get(day.date)?.points ?? null);
      const own = weekByStart.get(week.weekStart);
      row.push(own?.graded ? `${own.earned}/${own.possible}` : null);
    }
    const notes = student.weeks
      .flatMap((week) => week.days)
      .filter((day) => day.notes.trim())
      .map((day) => `${shortDate(day.date)}: ${day.notes.trim()}`)
      .join(" | ");
    row.push(student.portfolio.points, student.portfolio.max, student.portfolio.feedback, notes);
    return row;
  });

  return buildCsv(header, rows);
}
