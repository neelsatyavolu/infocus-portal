import { hasGradeableWork, letterGrade, weightedGradePercentage } from "@/src/lib/grading";
import { isExcludedFromGrading, loadNonGradableEmails } from "@/src/lib/gradable-roster";
import { prisma } from "@/src/lib/prisma";
import {
  semesterFinalGradeFor,
  semesterGradesExpiry,
  semesterGradesLocked,
  type SemesterGradeStudent,
  type SemesterGrades
} from "@/src/lib/semester-grades";
import { userDisplayName } from "@/src/lib/user-display";
import { getClassPolicy } from "@/src/server/class-policy";
import { getCycleTerm, getProgramConfig, updateProgramConfig } from "@/src/server/program-settings";
import { buildGradeSummary } from "@/src/server/student-grade-summary";

/** Students graded at once while saving: each summary runs several queries (Workers allow 6 connections). */
const SUMMARY_BATCH = 3;

export const GRADES_LOCKED_MESSAGE = "Grades are finalized for this semester. Turn off Finalized in the Grade Editor to change them.";

/** Check-ins across the counted cycles; null when none has been released yet. */
function sumOrNull(values: ReadonlyArray<number | null>) {
  const known = values.filter((value): value is number => value !== null);
  return known.length > 0 ? known.reduce((total, value) => total + value, 0) : null;
}

async function studentGrade(
  user: { id: string; name: string | null; nickname: string | null; email: string | null },
  portfolioPoints: number,
  grading: Awaited<ReturnType<typeof getClassPolicy>>["grading"]
): Promise<{ student: SemesterGradeStudent; cycleNumbers: number[] }> {
  const summary = await buildGradeSummary(user.id);
  // The saved grade counts the portfolio as full marks; Schoology has the real portfolio score.
  const input = {
    finalCutPoints: summary.countedFinalCutPoints,
    checkInPoints: summary.countedCheckInPoints,
    checkInPossible: summary.countedCheckInPossible,
    livestreamPoints: summary.livestreamPoints,
    participationEarned: summary.participationEarned,
    participationPossible: summary.participationPossible,
    portfolioPoints
  };
  const percentage = hasGradeableWork({ ...input, portfolioPoints: null }, grading) ? weightedGradePercentage(input, grading) : null;
  return {
    cycleNumbers: summary.cycleNumbers,
    student: {
      userId: user.id,
      name: userDisplayName(user) || user.name || user.email || "Unknown",
      email: user.email,
      percentage: percentage === null ? null : Number(percentage.toFixed(1)),
      letter: percentage === null ? null : letterGrade(percentage),
      finalCutPoints: summary.finalCutPoints,
      checkInPoints: sumOrNull(summary.countedCheckInPoints),
      checkInPossible: sumOrNull(summary.countedCheckInPossible),
      participationEarned: summary.participationEarned,
      participationPossible: summary.participationPossible,
      livestreamPoints: summary.livestreamPoints
    }
  };
}

/** Every graded student's final grade for the semester whose cycles are on now. */
export async function buildSemesterGrades(now = new Date()): Promise<SemesterGrades> {
  const [term, policy, users, nonGradable] = await Promise.all([
    getCycleTerm(),
    getClassPolicy(),
    prisma.user.findMany({ select: { id: true, name: true, nickname: true, email: true } }),
    loadNonGradableEmails()
  ]);
  const gradable = users
    .filter((user) => !isExcludedFromGrading(user, nonGradable))
    .sort((a, b) => (a.name ?? a.email ?? "").localeCompare(b.name ?? b.email ?? ""));

  const results: Awaited<ReturnType<typeof studentGrade>>[] = [];
  for (let index = 0; index < gradable.length; index += SUMMARY_BATCH) {
    const batch = gradable.slice(index, index + SUMMARY_BATCH);
    results.push(...(await Promise.all(batch.map((user) => studentGrade(user, policy.grading.portfolioPoints, policy.grading)))));
  }

  const cycleNumbers = results[0]?.cycleNumbers ?? [];
  const cycles = await prisma.packageCycle.findMany({
    where: { cycleNumber: { in: cycleNumbers } },
    select: { cycleNumber: true, focus: true }
  });
  const focusByCycle = new Map(cycles.map((cycle) => [cycle.cycleNumber, cycle.focus]));

  return {
    term,
    savedAt: now.toISOString(),
    finalizedAt: null,
    resetAt: null,
    expiresAt: null,
    cycles: cycleNumbers.map((cycleNumber) => ({ cycleNumber, focus: focusByCycle.get(cycleNumber) ?? "" })),
    students: results.map((result) => result.student)
  };
}

/** The expiry is worked out from the reset, so grades saved under an older rule follow the current one. */
export async function getSemesterGrades(): Promise<SemesterGrades | null> {
  const saved = (await getProgramConfig()).semesterGrades;
  if (!saved?.resetAt) return saved;
  return { ...saved, expiresAt: semesterGradesExpiry(saved.term, new Date(saved.resetAt)).toISOString() };
}

/**
 * Grade Editor → Finalized. On: saves every student's final grade and locks grade edits. Off:
 * drops the saved grades and unlocks, unless the semester has already been reset.
 */
export async function setSemesterGradesFinalized(finalized: boolean, now = new Date()) {
  const current = await getSemesterGrades();
  if (current?.resetAt && current.term === (await getCycleTerm())) {
    throw new Error("This semester has been reset. Its saved grades can't be changed.");
  }
  if (!finalized) {
    if (semesterGradesLocked(current)) await updateProgramConfig({ semesterGrades: null });
    return null;
  }
  if (semesterGradesLocked(current)) return current;
  const saved = { ...(await buildSemesterGrades(now)), finalizedAt: now.toISOString() };
  await updateProgramConfig({ semesterGrades: saved });
  return saved;
}

/** Throws when the current semester's grades are finalized. Call before any grade edit. */
export async function assertGradesUnlocked() {
  if (semesterGradesLocked(await getSemesterGrades())) {
    throw new Error(GRADES_LOCKED_MESSAGE);
  }
}

/**
 * The saved grades a semester reset keeps: the finalized ones when an exec finalized this
 * semester, otherwise saved now. Kept until semesterGradesExpiry.
 */
export async function semesterGradesForReset(term: 1 | 2, resetAt: Date): Promise<SemesterGrades> {
  const current = await getSemesterGrades();
  const base = current?.finalizedAt && !current.resetAt && current.term === term ? current : await buildSemesterGrades(resetAt);
  return { ...base, term, resetAt: resetAt.toISOString(), expiresAt: semesterGradesExpiry(term, resetAt).toISOString() };
}

/** The signed-in student's saved final grade, while it is visible. */
export async function getSemesterFinalGrade(userId: string, now = new Date()) {
  return semesterFinalGradeFor(await getSemesterGrades(), userId, now);
}

/** Daily: removes saved grades once they expire. */
export async function purgeExpiredSemesterGrades(now = new Date()) {
  const current = await getSemesterGrades();
  if (!current?.expiresAt || Date.parse(current.expiresAt) > now.getTime()) return false;
  await updateProgramConfig({ semesterGrades: null });
  return true;
}
