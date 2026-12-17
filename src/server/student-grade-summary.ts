import type { PlatformRole } from "@prisma/client";
import {
  hasGradeableWork,
  letterGrade,
  participationPointsForDate,
  weightedGradePercentage,
  type GradeInput
} from "@/src/lib/grading";
import { applyCycleRequirementQuota, isAssociateProducerRole } from "@/src/lib/package-cycle-requirements";
import { loadAssociateGradedCycles } from "@/src/server/associate-graded-cycles";
import { approvedExtensionDaysFor, effectiveDeadline } from "@/src/lib/package-extensions";
import { getPlatformRoleForEmail } from "@/src/lib/platform-admin";
import { unresolvedFinalCutPoints } from "@/src/lib/package-revisions";
import {
  checkInGradeForProgress,
  checkInOverrides,
  cycleCheckInDates,
  releasedCheckInScores,
  type CheckInScores
} from "@/src/lib/package-stages";
import { prisma } from "@/src/lib/prisma";
import { semesterForDate } from "@/src/lib/livestream";
import { getClassPolicy } from "@/src/server/class-policy";
import { portfolioPointsOrNull } from "@/src/lib/portfolio";
import { resolveLivestreamPointsForUser } from "@/src/server/livestream-credit";
import { getCycleNumbers } from "@/src/server/program-settings";
import { loadScheduleOverrides } from "@/src/server/school-calendar-overrides";
import { finalCutDeadlinePassed } from "@/src/lib/deadlines";

/**
 * Assembles every input the 2026-27 weighted grade needs for one student:
 * per-cycle final cuts, check-in credit released after each stage deadline,
 * livestream credit (hours → points), weekly participation, and the final portfolio.
 *
 * Pass `livestreamPoints` to override the auto-tracked value (tests / tools).
 * Omit or pass `undefined` to resolve from completed livestream hours.
 * Pass `known.platformRole` when the caller already resolved this user's role
 * (getPlatformRoleForEmail of their email) to skip re-reading the User row.
 */
export async function buildGradeSummary(
  userId: string,
  livestreamPoints?: number | null,
  known?: { platformRole: PlatformRole | null }
) {
  const cycleNumbers = await getCycleNumbers();
  const policy = await getClassPolicy();
  const grading = policy.grading;
  const semesterLabel = semesterForDate(new Date(), policy).label;

  const [grades, rows, participation, portfolio, cycles, scheduleOverrides, resolvedLivestream, role, pickedByUser] =
    await Promise.all([
      prisma.packageGrade.findMany({
        where: { userId, cycleNumber: { in: cycleNumbers } }
      }),
      prisma.packageProgressRow.findMany({
        where: {
          cycleNumber: { in: cycleNumbers },
          members: { some: { userId } }
        },
        include: {
          approval: { select: { stage: true } },
          extensionRequests: { where: { status: "APPROVED" }, select: { requestedDays: true, grantedDays: true, grantedUserIds: true } },
          _count: { select: { proofOfContacts: true } },
          stageMedia: { where: { stage: "a-roll" }, select: { id: true } }
        }
      }),
      prisma.participationEntry.findMany({ where: { userId } }),
      prisma.portfolioGrade.findUnique({
        where: { userId_semester: { userId, semester: semesterLabel } }
      }),
      prisma.packageCycle.findMany({
        where: { cycleNumber: { in: cycleNumbers } },
        select: {
          cycleNumber: true,
          pitchingDate: true,
          proofOfContactDate: true,
          aRollBRollDate: true,
          initialCutDate: true,
          finalCutDate: true
        }
      }),
      loadScheduleOverrides(),
      livestreamPoints === undefined ? resolveLivestreamPointsForUser(userId) : Promise.resolve(livestreamPoints),
      known
        ? Promise.resolve(known.platformRole)
        : prisma.user.findUnique({ where: { id: userId }, select: { email: true } }).then((user) =>
            getPlatformRoleForEmail(user?.email)
          ),
      loadAssociateGradedCycles([userId])
    ]);

  const gradeByCycle = new Map(grades.map((grade) => [grade.cycleNumber, grade]));
  const rowByCycle = new Map(rows.map((row) => [row.cycleNumber, row]));
  const cycleByNumber = new Map(cycles.map((cycle) => [cycle.cycleNumber, cycle]));
  const finalCutDateByCycle = new Map(cycles.map((cycle) => [cycle.cycleNumber, cycle.finalCutDate]));

  const now = new Date();
  const associate = isAssociateProducerRole(role);

  const rawFinalCutPoints = cycleNumbers.map((cycleNumber) => {
    const grade = gradeByCycle.get(cycleNumber);
    const row = rowByCycle.get(cycleNumber);
    if (grade?.finalCutState) return null;
    const awarded = grade?.awardedFinalCutPoints ?? null;
    const official = awarded === null ? null : (grade?.finalCutPoints ?? awarded);
    const approvedDays = approvedExtensionDaysFor(row, userId);
    const deadline = effectiveDeadline(finalCutDateByCycle.get(cycleNumber) ?? null, approvedDays);
    const hasValidFinalCut = Boolean(row?.finalCutMediaItemId && row.approval?.stage === "APPROVED");
    const deadlinePassed = finalCutDeadlinePassed(deadline, now);

    return unresolvedFinalCutPoints({
      awardedPoints: awarded,
      officialPoints: official,
      deadlinePassed: associate && !row ? false : deadlinePassed,
      hasValidFinalCut
    });
  });

  // Each stage's own score too (null = not released yet), for the detailed grade export.
  const checkInScores: CheckInScores[] = [];
  const checkInGrades = cycleNumbers.map((cycleNumber) => {
    const cycle = cycleByNumber.get(cycleNumber);
    const row = rowByCycle.get(cycleNumber);
    if (associate && !row) {
      const grade = checkInGradeForProgress({ now, dates: {}, row: null, pointsPerCheckIn: grading.packages.checkInPoints });
      checkInScores.push(releasedCheckInScores(grade, {}, now, {}, grading.packages.checkInPoints));
      return grade;
    }
    const dates = cycle ? cycleCheckInDates(cycle, approvedExtensionDaysFor(row, userId)) : {};
    const overrides = checkInOverrides(gradeByCycle.get(cycleNumber));
    const grade = checkInGradeForProgress({
      now,
      dates,
      overrides,
      pointsPerCheckIn: grading.packages.checkInPoints,
      row: row
        ? {
            pitching: row.pitching,
            proofOfContact: row.proofOfContact,
            aRollBRoll: row.aRollBRoll,
            initialCut: row.initialCut,
            brainstormDocUrl: row.brainstormDocUrl,
            proofOfContactCount: row._count.proofOfContacts,
            hasARollMedia: row.stageMedia.length > 0,
            hasInitialCutMedia: Boolean(row.initialCutMediaItemId)
          }
        : null
    });
    checkInScores.push(releasedCheckInScores(grade, dates, now, overrides, grading.packages.checkInPoints));
    return grade;
  });
  const quota = applyCycleRequirementQuota(
    cycleNumbers.map((cycleNumber, index) => {
      const row = rowByCycle.get(cycleNumber);
      const checkIn = checkInGrades[index]!;
      const deadline = effectiveDeadline(
        finalCutDateByCycle.get(cycleNumber) ?? null,
        approvedExtensionDaysFor(row, userId)
      );
      return {
        cycleNumber,
        isMember: Boolean(row),
        finalCutPoints: rawFinalCutPoints[index] ?? null,
        finalCutExcluded: Boolean(gradeByCycle.get(cycleNumber)?.finalCutState),
        checkInPoints: checkIn.earned,
        checkInPossible: checkIn.earned === null ? null : checkIn.possible,
        finalDeadlinePassed: finalCutDeadlinePassed(deadline, now)
      };
    }),
    role,
    pickedByUser.get(userId),
    grading
  );
  const finalCutPoints = quota.displayFinalCutPoints;
  const checkInPoints = quota.displayCheckInPoints;
  const checkInPossible = quota.displayCheckInPossible;
  const checkInStages = checkInGrades.map((grade, index) => ({
    cycleNumber: cycleNumbers[index]!,
    ...grade.stages
  }));

  const participationEarned = participation.reduce((total, entry) => {
    const possible = participationPointsForDate(entry.date, scheduleOverrides, grading, policy);
    return possible > 0 ? total + entry.points : total;
  }, 0);
  const participationPossible = participation.reduce(
    (total, entry) => total + participationPointsForDate(entry.date, scheduleOverrides, grading, policy),
    0
  );

  const effectiveLivestream = resolvedLivestream;

  const input: GradeInput = {
    finalCutPoints: quota.countedFinalCutPoints,
    checkInPoints: quota.countedCheckInPoints,
    checkInPossible: quota.countedCheckInPossible,
    livestreamPoints: effectiveLivestream,
    participationEarned,
    participationPossible,
    portfolioPoints: portfolioPointsOrNull(portfolio?.points)
  };

  // A student with nothing gradeable yet has no grade, not a zero.
  const gradeable = hasGradeableWork(input, grading);
  const percentage = gradeable ? weightedGradePercentage(input, grading) : null;

  return {
    cycleNumbers,
    finalCutPoints,
    checkInPoints,
    checkInPossible,
    countedFinalCutPoints: quota.countedFinalCutPoints,
    countedCheckInPoints: quota.countedCheckInPoints,
    countedCheckInPossible: quota.countedCheckInPossible,
    checkInStages,
    checkInScores,
    /** EXEMPT / UNGRADED per cycle (its final cut leaves the grade); null otherwise. */
    finalCutStates: cycleNumbers.map((cycleNumber) => gradeByCycle.get(cycleNumber)?.finalCutState ?? null),
    livestreamPoints: effectiveLivestream,
    participationEarned,
    participationPossible,
    portfolioPoints: portfolioPointsOrNull(portfolio?.points),
    maxPortfolioPoints: grading.portfolioPoints,
    percentage,
    letter: percentage === null ? null : letterGrade(percentage)
  };
}
