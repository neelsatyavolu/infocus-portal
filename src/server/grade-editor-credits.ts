import type { PlatformRole } from "@prisma/client";
import { semesterForDate } from "@/src/lib/livestream";
import { getClassPolicy } from "@/src/server/class-policy";
import {
  applyCycleRequirementQuota,
  isAssociateProducerRole,
  semesterCheckInMax
} from "@/src/lib/package-cycle-requirements";
import { finalCutDeadlinePassed } from "@/src/lib/deadlines";
import { approvedExtensionDaysFor, effectiveDeadline } from "@/src/lib/package-extensions";
import { cycleSemesterTerm } from "@/src/lib/package-grades";
import { PLATFORM_SUPER_ADMIN_EMAIL, normalizeEmail } from "@/src/lib/platform-admin";
import {
  CHECK_IN_STATE_SELECT,
  checkInGradeForProgress,
  checkInOverrides,
  releasedCheckInScores,
  type CheckInScores,
  cycleCheckInDates,
  sumReleasedCheckIns,
  type CheckInProgressSnapshot
} from "@/src/lib/package-stages";
import { portfolioPointsOrNull } from "@/src/lib/portfolio";
import { prisma } from "@/src/lib/prisma";
import { loadAssociateGradedCycles } from "@/src/server/associate-graded-cycles";
import { completedLivestreamHoursByUserIds, resolveLivestreamPointsByUserIds } from "@/src/server/livestream-credit";

export type GradeEditorCycleDates = {
  cycleNumber: number;
  pitchingDate: Date | null;
  proofOfContactDate: Date | null;
  aRollBRollDate: Date | null;
  initialCutDate: Date | null;
  finalCutDate?: Date | null;
};

export type GradeEditorCredits = {
  checkInScoresByCycle: Record<number, CheckInScores>;
  /** Effective Final Cut deadline passed with no approved Final Cut on the package: an automatic 0/50. */
  finalCutMissingByCycle: Record<number, boolean>;
  checkInPoints: number | null;
  checkInPossible: number | null;
  /** Associate producer: an executive can pick which cycles count (Grade Editor). */
  associate: boolean;
  /** The executive's picks (stored cycle numbers), or null for the automatic rule. */
  gradedCycles: number[] | null;
  /** False for a cycle the picks leave out of the grade. Empty without picks. */
  countedByCycle: Record<number, boolean>;
  livestreamPoints: number | null;
  livestreamHours: number;
  portfolioPoints: number | null;
};

export async function loadGradeEditorCredits(input: {
  userIds: string[];
  cycles: GradeEditorCycleDates[];
  now?: Date;
}): Promise<{
  checkInPossible: number;
  byUserId: Map<string, GradeEditorCredits>;
}> {
  const now = input.now ?? new Date();
  const cycleNumbers = input.cycles.map((cycle) => cycle.cycleNumber);
  const policy = await getClassPolicy();
  const grading = policy.grading;
  const semester = semesterForDate(now, policy);
  const term = semester.term;
  const termCycleCount = input.cycles.filter((cycle) => cycleSemesterTerm(cycle.cycleNumber) === term).length;
  const reporterMax = semesterCheckInMax(null, term, termCycleCount, grading);

  const emptyCredits = (): GradeEditorCredits => ({
    checkInScoresByCycle: {},
    finalCutMissingByCycle: {},
    checkInPoints: null,
    checkInPossible: null,
    associate: false,
    gradedCycles: null,
    countedByCycle: {},
    livestreamPoints: null,
    livestreamHours: 0,
    portfolioPoints: null
  });

  const byUserId = new Map<string, GradeEditorCredits>();
  for (const userId of input.userIds) {
    byUserId.set(userId, emptyCredits());
  }

  if (input.userIds.length === 0) {
    return { checkInPossible: reporterMax, byUserId };
  }

  const [rows, portfolios, livestreamByUser, users, grades, livestreamHoursByUser, pickedByUser] = await Promise.all([
    cycleNumbers.length === 0
      ? Promise.resolve([])
      : prisma.packageProgressRow.findMany({
          where: {
            cycleNumber: { in: cycleNumbers },
            members: { some: { userId: { in: input.userIds } } }
          },
          select: {
            cycleNumber: true,
            pitching: true,
            proofOfContact: true,
            aRollBRoll: true,
            initialCut: true,
            brainstormDocUrl: true,
            initialCutMediaItemId: true,
            finalCutMediaItemId: true,
            approval: { select: { stage: true } },
            _count: { select: { proofOfContacts: true } },
            stageMedia: { where: { stage: "a-roll" }, select: { id: true } },
            extension: true,
            extensionRequests: { where: { status: "APPROVED" }, select: { requestedDays: true, grantedDays: true, grantedUserIds: true } },
            members: {
              where: { userId: { in: input.userIds } },
              select: { userId: true }
            }
          }
        }),
    prisma.portfolioGrade.findMany({
      where: { userId: { in: input.userIds }, semester: semester.label },
      select: { userId: true, points: true }
    }),
    resolveLivestreamPointsByUserIds(input.userIds, now),
    prisma.user.findMany({
      where: { id: { in: input.userIds } },
      select: { id: true, email: true }
    }),
    prisma.packageGrade.findMany({
      where: { userId: { in: input.userIds }, cycleNumber: { in: cycleNumbers } },
      select: { ...CHECK_IN_STATE_SELECT, userId: true, cycleNumber: true, pitchingPoints: true, proofOfContactPoints: true, aRollBRollPoints: true, initialCutPoints: true }
    }),
    completedLivestreamHoursByUserIds(input.userIds, semester),
    loadAssociateGradedCycles(input.userIds)
  ]);

  const emails = users.map((user) => normalizeEmail(user.email)).filter(Boolean);
  const assignments =
    emails.length === 0
      ? []
      : await prisma.platformRoleAssignment.findMany({
          where: { email: { in: emails, mode: "insensitive" } },
          select: { email: true, role: true }
        });
  const roleByEmail = new Map(
    assignments.map((entry) => [normalizeEmail(entry.email), entry.role] as const)
  );
  const roleByUserId = new Map<string, PlatformRole | null>();
  for (const user of users) {
    const email = normalizeEmail(user.email);
    roleByUserId.set(
      user.id,
      email && email === PLATFORM_SUPER_ADMIN_EMAIL ? "SUPER_ADMIN" : (roleByEmail.get(email) ?? null)
    );
  }

  const snapshotByUserCycle = new Map<string, CheckInProgressSnapshot>();
  const extensionDaysByUserCycle = new Map<string, number>();
  const validFinalCutByUserCycle = new Set<string>();
  for (const row of rows) {
    const hasValidFinalCut = Boolean(row.finalCutMediaItemId && row.approval?.stage === "APPROVED");
    const snapshot: CheckInProgressSnapshot = {
      pitching: row.pitching,
      proofOfContact: row.proofOfContact,
      aRollBRoll: row.aRollBRoll,
      initialCut: row.initialCut,
      brainstormDocUrl: row.brainstormDocUrl,
      proofOfContactCount: row._count.proofOfContacts,
      hasARollMedia: row.stageMedia.length > 0,
      hasInitialCutMedia: Boolean(row.initialCutMediaItemId)
    };
    for (const member of row.members) {
      snapshotByUserCycle.set(`${member.userId}:${row.cycleNumber}`, snapshot);
      extensionDaysByUserCycle.set(`${member.userId}:${row.cycleNumber}`, approvedExtensionDaysFor(row, member.userId));
      if (hasValidFinalCut) validFinalCutByUserCycle.add(`${member.userId}:${row.cycleNumber}`);
    }
  }

  const gradeByUserCycle = new Map(grades.map((grade) => [`${grade.userId}:${grade.cycleNumber}`, grade]));
  for (const userId of input.userIds) {
    const credits = byUserId.get(userId) ?? emptyCredits();
    const role = roleByUserId.get(userId) ?? null;
    const associate = isAssociateProducerRole(role);
    const picked = associate ? (pickedByUser.get(userId) ?? null) : null;
    const pickedSet = new Set(picked ?? []);
    const perCycle = input.cycles.map((cycle) => {
      const row = snapshotByUserCycle.get(`${userId}:${cycle.cycleNumber}`) ?? null;
      const overrides = checkInOverrides(gradeByUserCycle.get(`${userId}:${cycle.cycleNumber}`));
      const extensionDays = extensionDaysByUserCycle.get(`${userId}:${cycle.cycleNumber}`) ?? 0;
      const dates = associate && !row ? {} : cycleCheckInDates(cycle, extensionDays);
      const finalDeadline = effectiveDeadline(cycle.finalCutDate ?? null, extensionDays);
      const grade =
        associate && !row
          ? checkInGradeForProgress({ now, dates: {}, row: null, pointsPerCheckIn: grading.packages.checkInPoints })
          : checkInGradeForProgress({
              now,
              dates,
              row,
              overrides,
              pointsPerCheckIn: grading.packages.checkInPoints
            });
      credits.checkInScoresByCycle[cycle.cycleNumber] = releasedCheckInScores(
        grade,
        dates,
        now,
        overrides,
        grading.packages.checkInPoints
      );
      const finalDeadlinePassed = finalCutDeadlinePassed(finalDeadline, now);
      // Same rule as the student gradebook: an associate is not zeroed for a cycle they skipped,
      // unless an executive picked that cycle for their grade.
      credits.finalCutMissingByCycle[cycle.cycleNumber] =
        finalDeadlinePassed &&
        !(associate && !row && !pickedSet.has(cycle.cycleNumber)) &&
        !validFinalCutByUserCycle.has(`${userId}:${cycle.cycleNumber}`);
      return {
        cycleNumber: cycle.cycleNumber,
        isMember: Boolean(row),
        finalCutPoints: null as number | null,
        checkInPoints: grade.earned,
        checkInPossible: grade.earned === null ? null : grade.possible,
        finalDeadlinePassed
      };
    });
    const quota = applyCycleRequirementQuota(perCycle, role, picked, grading);
    credits.associate = associate;
    credits.gradedCycles = picked;
    // Only semesters with picks: elsewhere the Total view keeps counting every cycle as before.
    const pickedTerms = new Set((picked ?? []).map(cycleSemesterTerm));
    credits.countedByCycle = Object.fromEntries(
      perCycle
        .map((entry, index) => [entry.cycleNumber, quota.countedCycles[index]!] as const)
        .filter(([cycleNumber]) => pickedTerms.has(cycleSemesterTerm(cycleNumber)))
    );
    const counted = sumReleasedCheckIns(
      quota.countedCheckInPoints.map((earned, index) => ({
        earned,
        possible: quota.countedCheckInPossible[index] ?? 0,
        stages: {
          pitching: false,
          proofOfContact: false,
          aRollBRoll: false,
          initialCut: false
        }
      }))
    );
    // Only stages whose deadline has passed count, like the student gradebook (no credit for
    // work that is not due yet). Ungraded and exempt stages are already left out.
    credits.checkInPoints = counted.possible > 0 ? counted.earned : null;
    credits.checkInPossible = counted.possible > 0 ? counted.possible : null;
    credits.livestreamPoints = livestreamByUser.get(userId) ?? null;
    credits.livestreamHours = livestreamHoursByUser.get(userId) ?? 0;
    byUserId.set(userId, credits);
  }

  for (const portfolio of portfolios) {
    const credits = byUserId.get(portfolio.userId);
    if (credits) {
      credits.portfolioPoints = portfolioPointsOrNull(portfolio.points);
    }
  }

  return { checkInPossible: reporterMax, byUserId };
}
