import { z } from "zod";
import { pacificYear } from "@/src/lib/season-window";

/**
 * A semester's final grades, saved when an exec finalizes them (Grade Editor) or, if nobody did,
 * when the semester is reset. While the semester is finalized and not yet reset, every grade edit
 * is locked. After the reset the saved grades stay for SEMESTER_GRADES_KEEP_DAYS, then go.
 * Stored on ProgramSetting.config.semesterGrades (src/lib/program-config.ts).
 */
export const SEMESTER_GRADES_KEEP_DAYS = 14;

const studentSchema = z.object({
  userId: z.string(),
  name: z.string(),
  email: z.string().nullable(),
  /** The final grade, counting the portfolio as full marks. Null: nothing graded. */
  percentage: z.number().nullable(),
  letter: z.string().nullable(),
  /** Per saved cycle, in `cycles` order. */
  finalCutPoints: z.array(z.number().nullable()),
  checkInPoints: z.number().nullable(),
  checkInPossible: z.number().nullable(),
  participationEarned: z.number(),
  participationPossible: z.number(),
  livestreamPoints: z.number().nullable()
});

export const semesterGradesSchema = z.object({
  term: z.union([z.literal(1), z.literal(2)]),
  /** ISO time the grades were saved. */
  savedAt: z.string(),
  /** ISO time an exec finalized them; null when the reset saved them. */
  finalizedAt: z.string().nullable(),
  /** ISO time the semester was reset; null until then. */
  resetAt: z.string().nullable(),
  /** ISO time the saved grades go away (reset + 14 days); null until the reset. */
  expiresAt: z.string().nullable(),
  cycles: z.array(z.object({ cycleNumber: z.number().int(), focus: z.string() })),
  students: z.array(studentSchema)
});

export type SemesterGrades = z.infer<typeof semesterGradesSchema>;
export type SemesterGradeStudent = z.infer<typeof studentSchema>;

/** Saved grades anyone may still see: finalized or reset, and not past their 14 days. */
export function semesterGradesVisible(grades: SemesterGrades | null, now = new Date()): grades is SemesterGrades {
  if (!grades) return false;
  if (grades.expiresAt && Date.parse(grades.expiresAt) <= now.getTime()) return false;
  return Boolean(grades.finalizedAt || grades.resetAt);
}

/** Grade edits are locked: the current semester's grades are finalized and it isn't reset yet. */
export function semesterGradesLocked(grades: SemesterGrades | null) {
  return Boolean(grades?.finalizedAt && !grades.resetAt);
}

export function semesterGradesExpiry(resetAt: Date) {
  return new Date(resetAt.getTime() + SEMESTER_GRADES_KEEP_DAYS * 24 * 60 * 60 * 1000);
}

/** One student's saved grade, for their home page. */
export type SemesterFinalGrade = {
  term: 1 | 2;
  percentage: number | null;
  letter: string | null;
  finalizedAt: string | null;
  expiresAt: string | null;
};

/** Null once a new year starts (Pacific): Semester 1's grade leaves Home on January 1, even inside its 14 days. */
export function semesterFinalGradeFor(grades: SemesterGrades | null, userId: string, now = new Date()): SemesterFinalGrade | null {
  if (!semesterGradesVisible(grades, now)) return null;
  if (pacificYear(now) > pacificYear(new Date(grades.savedAt))) return null;
  const student = grades.students.find((entry) => entry.userId === userId);
  if (!student) return null;
  return {
    term: grades.term,
    percentage: student.percentage,
    letter: student.letter,
    finalizedAt: grades.finalizedAt,
    expiresAt: grades.expiresAt
  };
}

function csvCell(value: string | number | null) {
  if (value === null) return "";
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** The saved grades as a CSV (Grade Editor → S1 grades → Download). */
export function semesterGradesCsv(grades: SemesterGrades, cycleName: (cycleNumber: number) => string) {
  const header = [
    "Name",
    "Email",
    "Final grade (%)",
    "Letter",
    ...grades.cycles.map((cycle) => `${cycleName(cycle.cycleNumber)} Final Cut`),
    "Check-ins",
    "Check-ins possible",
    "Participation",
    "Participation possible",
    "Livestream"
  ];
  const rows = grades.students.map((student) => [
    student.name,
    student.email,
    student.percentage,
    student.letter,
    ...grades.cycles.map((_, index) => student.finalCutPoints[index] ?? null),
    student.checkInPoints,
    student.checkInPossible,
    student.participationEarned,
    student.participationPossible,
    student.livestreamPoints
  ]);
  return [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\n");
}
