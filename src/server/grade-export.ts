import { isExcludedFromGrading, loadNonGradableEmails } from "@/src/lib/gradable-roster";
import { packageCategoryScore, participationCategoryScore } from "@/src/lib/grading";
import type { GradeExport, GradeExportStudent } from "@/src/lib/grade-export";
import { semesterForDate } from "@/src/lib/livestream";
import { cycleSemesterTerm } from "@/src/lib/package-grades";
import { getPlatformRoleForEmail } from "@/src/lib/platform-admin";
import { prisma } from "@/src/lib/prisma";
import { userDisplayName } from "@/src/lib/user-display";
import { getClassPolicy } from "@/src/server/class-policy";
import { buildGradeSummary } from "@/src/server/student-grade-summary";
import { loadGradebookExtras } from "@/src/server/student-gradebook";

/** Students loaded at once: each gradebook runs several queries (Workers allow 6 connections). */
const EXPORT_BATCH = 3;

type ExportUser = { id: string; name: string | null; nickname: string | null; email: string | null };

async function studentExport(
  user: ExportUser,
  focusByCycle: ReadonlyMap<number, string>,
  policy: Awaited<ReturnType<typeof getClassPolicy>>
): Promise<GradeExportStudent> {
  const platformRole = await getPlatformRoleForEmail(user.email);
  const summary = await buildGradeSummary(user.id, undefined, { platformRole });
  const extras = await loadGradebookExtras(user.id, summary.cycleNumbers, summary.checkInStages);
  const input = {
    finalCutPoints: summary.countedFinalCutPoints,
    checkInPoints: summary.countedCheckInPoints,
    checkInPossible: summary.countedCheckInPossible,
    livestreamPoints: summary.livestreamPoints,
    participationEarned: summary.participationEarned,
    participationPossible: summary.participationPossible,
    portfolioPoints: summary.portfolioPoints
  };

  return {
    userId: user.id,
    name: userDisplayName(user) || user.name || user.email || "Unknown",
    email: user.email,
    percentage: summary.percentage === null ? null : Number(summary.percentage.toFixed(1)),
    letter: summary.letter,
    packages: packageCategoryScore(input, policy.grading),
    participation: participationCategoryScore(input),
    portfolio: {
      points: summary.portfolioPoints,
      max: summary.maxPortfolioPoints,
      feedback: extras.portfolioFeedback,
      link: extras.portfolioLink
    },
    livestream: {
      hours: extras.livestreamHours,
      requiredHours: extras.requiredLivestreamHours,
      points: summary.livestreamPoints,
      managed: extras.managedLivestreams
    },
    cycles: summary.cycleNumbers.flatMap((cycleNumber, index) =>
      focusByCycle.has(cycleNumber)
        ? [{
            cycleNumber,
            focus: focusByCycle.get(cycleNumber) ?? "",
            finalCut: summary.finalCutStates[index] ?? summary.finalCutPoints[index] ?? null,
            checkIns: summary.checkInScores[index]!,
            checkInEarned: summary.checkInPoints[index] ?? null,
            checkInPossible: summary.checkInPossible[index] ?? null
          }]
        : []
    ),
    weeks: extras.weeks
  };
}

/** Every graded student's gradebook for the current semester, sorted by name. */
export async function buildGradeExport(now = new Date()): Promise<GradeExport> {
  const [policy, users, nonGradable, cycles] = await Promise.all([
    getClassPolicy(),
    prisma.user.findMany({ select: { id: true, name: true, nickname: true, email: true } }),
    loadNonGradableEmails(),
    prisma.packageCycle.findMany({ orderBy: { cycleNumber: "asc" }, select: { cycleNumber: true, focus: true } })
  ]);
  const semester = semesterForDate(now, policy);
  const semesterCycles = cycles.filter((cycle) => cycleSemesterTerm(cycle.cycleNumber) === semester.term);
  const focusByCycle = new Map(semesterCycles.map((cycle) => [cycle.cycleNumber, cycle.focus]));
  const gradable = users
    .filter((user) => !isExcludedFromGrading(user, nonGradable))
    .map((user) => ({ user, name: userDisplayName(user) || user.name || user.email || "" }))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((entry) => entry.user);

  const students: GradeExportStudent[] = [];
  for (let index = 0; index < gradable.length; index += EXPORT_BATCH) {
    const batch = gradable.slice(index, index + EXPORT_BATCH);
    students.push(...(await Promise.all(batch.map((user) => studentExport(user, focusByCycle, policy)))));
  }

  const weights = policy.grading.weights;
  return {
    generatedAt: now.toISOString(),
    semesterLabel: semester.label,
    weights: { packages: weights.packages, participation: weights.participation, portfolio: weights.portfolio },
    finalCutPoints: policy.grading.packages.finalCutPoints,
    checkInPoints: policy.grading.packages.checkInPoints,
    cycles: semesterCycles,
    students
  };
}
