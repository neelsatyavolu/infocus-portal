import { recordAssociateReviewHistory } from "@/src/server/associate-review-history";
import { assertGradesUnlocked } from "@/src/server/semester-grades";
import { MediaStatus, type PlatformRole, type Prisma } from "@prisma/client";
import { cookies } from "next/headers";
import { hasPlatformRole, isExecutiveProducer } from "@/src/lib/platform-admin";
import {
  canGradeFinalCut,
  clampFinalCutPart,
  legacyGroupGradeComplete,
  memberGradeStatus,
  roundToTenth
} from "@/src/lib/package-final-cut-scores";
import {
  applyLatePenalty,
  approvedExtensionDaysFor,
  calculateLatePenalty,
  memberLatePenaltyMultiplier,
  effectiveDeadline
} from "@/src/lib/package-extensions";
import {
  CYCLE_STAGE_FOLDERS,
  STUDENT_CYCLE_COOKIE,
  studentCanUpload,
  studentCycleChoice,
  studentStageUnlocked,
  type CycleStageSlug
} from "@/src/lib/package-cycle-gates";
import { associateReviewClosed, remainingFromApproval } from "@/src/lib/package-approval";
import { producerMayActOnPackage } from "@/src/lib/package-producer-assignment";
import { applyInitialCutUpload, groupFolderName, initialCutVersionTitle } from "@/src/lib/package-cut-transitions";
import { getSkipAdviserReview } from "@/src/server/skip-adviser-review";
import { versionApprovedInStage, versionsForReviewStage } from "@/src/lib/initial-cut-review-versions";
import { officialFinalCutPoints } from "@/src/lib/package-review-mail";
import {
  cycleGradesArePublished,
  normalizeCycleGradeFeedback,
  sharedGradeFeedback
} from "@/src/lib/package-cycle-grades";
import { sendGradeEmails } from "@/src/lib/email";
import { gradePercentage, gradeTotal } from "@/src/lib/package-grades";
import {
  capAwardedForRevision,
  finalCutReopened,
  groupAllowsSecondFinalCut,
  isEligibleForSecondRevision,
  mayReopenFinalCut,
  memberGradeLocked,
  nextMemberRevisionCount,
  previewFinalCutOfficial
} from "@/src/lib/package-revisions";
import { afterResponse } from "@/src/lib/after-response";
import { resolveCardMediaUrls } from "@/src/lib/media-card-urls";
import { resolveChosenPosterUrl } from "@/src/lib/media-playback";
import { buildCycleStageNasPath, isNasStorageEnabled, nasMintUploadSession } from "@/src/lib/nas-storage";
import { parseClipComment } from "@/src/lib/package-clip-comments";
import { finalCutTurnInDateKey, finalCutDeadlinePassed } from "@/src/lib/deadlines";
import { finalCutHeadline } from "@/src/lib/package-headline";
import { normalizeToss } from "@/src/lib/package-toss";
import { loadPackageOfCyclePanel, packageOfCycleReleased } from "@/src/server/package-of-cycle";
import { isRollKind, parseRollTitle, rollKindFolder, titledWithRollKind, type RollKind } from "@/src/lib/package-roll-kind";
import { prisma } from "@/src/lib/prisma";
import { labeledUser, userDisplayName } from "@/src/lib/user-display";
import { getOrCreateApproval, loadApprovalView } from "@/src/server/package-approval-service";
import {
  allCycleStageStatuses,
  aRollUploadIsNew,
  earlyStageNeedsChanges,
  emptyCycleStageStatusInput,
  stageFeedbackNeedsChanges
} from "@/src/lib/package-stage-status";
import { APPROVAL_COMMENT_PREFIX, isApprovalComment } from "@/src/lib/package-stage-comments";
import { loadStageCommentUnread } from "@/src/server/package-stage-comments";
import { notifyARollUploaded, notifyFinalCutUploaded, notifyPackageReview } from "@/src/server/package-review-notify";
import { ensurePackageProgressDefaults, loadRequiredFinalCutGraders } from "@/src/server/package-progress-data";
import { ensureCycleMediaFolder } from "@/src/server/cycle-project-folders";
import { getWorkTurnInClosedAfter } from "@/src/server/program-settings";
import { getClassPolicy } from "@/src/server/class-policy";
import { workTurnInClosedMessage } from "@/src/lib/work-turn-in";
import { mayRejectPackage, turnInReopenedFor } from "@/src/lib/package-rejection";

export function lastName(name: string | null | undefined) {
  const parts = (name ?? "").trim().split(/\s+/);
  return parts[parts.length - 1] || "";
}

/** An upload time as the Pacific day it counts toward the Final Cut deadline. */
function uploadTurnInDate(uploadedAt: Date, finalCutDate: Date | null) {
  return new Date(`${finalCutTurnInDateKey(uploadedAt, finalCutDate)}T00:00:00.000Z`);
}

type CycleList = Awaited<ReturnType<typeof ensurePackageProgressDefaults>>;

/** `cycles`: the caller's ensurePackageProgressDefaults() result, so it is not read twice. */
export async function resolveActiveCycleNumber(requested?: number | null, cycles?: CycleList) {
  const list = cycles ?? (await ensurePackageProgressDefaults());
  if (requested && list.some((cycle) => cycle.cycleNumber === requested)) {
    return requested;
  }
  const now = new Date();
  return (
    list.find((cycle) => !finalCutDeadlinePassed(cycle.finalCutDate, now))?.cycleNumber ??
    list[list.length - 1]?.cycleNumber ??
    1
  );
}

/** The cycle picked in the sidebar's cycle switch (STUDENT_CYCLE_COOKIE); null outside a request. */
async function preferredStudentCycle() {
  try {
    const value = Number((await cookies()).get(STUDENT_CYCLE_COOKIE)?.value);
    return Number.isInteger(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

/** The student's cycle and, while they may switch, the cycles to pick from (studentCycleChoice). */
export async function resolveStudentCycleChoice(userId: string, cycles?: CycleList) {
  const active = await resolveActiveCycleNumber(null, cycles);
  if (active <= 1) return { cycleNumber: active, choices: null };
  const [rows, preferred] = await Promise.all([
    prisma.packageProgressRow.findMany({
      where: { cycleNumber: { gte: 1, lte: active }, members: { some: { userId } } },
      select: { cycleNumber: true, finalCutMediaItemId: true, finalCut: true }
    }),
    preferredStudentCycle()
  ]);
  return studentCycleChoice(active, rows, preferred);
}

/** Active cycle for a student's own tabs; an explicit valid request wins. */
export async function resolveStudentCycleNumber(userId: string, requested?: number | null, cycles?: CycleList) {
  if (requested) {
    const active = await resolveActiveCycleNumber(requested, cycles);
    if (active === requested) return active;
  }
  return (await resolveStudentCycleChoice(userId, cycles)).cycleNumber;
}

const STAGE_ROW_INCLUDE = {
  members: { include: { user: { select: { id: true, name: true, nickname: true, email: true } } } },
  assignedProducer: { select: { id: true, name: true, nickname: true, email: true } },
  approval: {
    select: {
      stage: true,
      controversial: true,
      signoffs: { select: { userId: true, stage: true, approved: true, createdAt: true } }
    }
  },
  initialCutMediaItem: { include: { currentVersion: true, versions: { orderBy: { versionNumber: "asc" } } } },
  finalCutMediaItem: { include: { currentVersion: true } },
  stageMedia: {
    where: { stage: "a-roll" },
    include: { mediaItem: { include: { currentVersion: true } } }
  }
} satisfies Prisma.PackageProgressRowInclude;

export async function loadStudentCycleRow(userId: string, cycleNumber: number) {
  return prisma.packageProgressRow.findFirst({
    where: { cycleNumber, members: { some: { userId } } },
    include: STAGE_ROW_INCLUDE
  });
}

/**
 * The student's row on their own cycle (resolveStudentCycleNumber + loadStudentCycleRow).
 * When earlier cycles decide which one that is, every row up to the active cycle loads in one query and
 * their Final Cuts (and the sidebar's cycle switch) pick, instead of a check and then a
 * second read.
 */
async function loadStudentStageRow(userId: string, requested?: number | null) {
  const active = await resolveActiveCycleNumber(requested);
  if ((requested && active === requested) || active <= 1) {
    return loadStudentCycleRow(userId, active);
  }
  const [rows, preferred] = await Promise.all([
    prisma.packageProgressRow.findMany({
      where: { cycleNumber: { gte: 1, lte: active }, members: { some: { userId } } },
      include: STAGE_ROW_INCLUDE
    }),
    preferredStudentCycle()
  ]);
  const { cycleNumber } = studentCycleChoice(active, rows, preferred);
  return rows.find((row) => row.cycleNumber === cycleNumber) ?? null;
}

/** Runs `task` over `items` with at most `limit` at once (Workers allow 6 open connections), in order. */
async function mapWithLimit<T, R>(items: T[], limit: number, task: (item: T) => Promise<R>) {
  const results = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await task(items[index]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

async function ensureCycleProject(cycleNumber: number) {
  const name = `Cycle ${cycleNumber}`;
  const existing = await prisma.project.findFirst({ where: { name } });
  if (existing) return existing;

  const workspace = await prisma.workspace.findFirst({ orderBy: { createdAt: "asc" } });
  if (!workspace) {
    throw new Error("NOT_FOUND");
  }

  return prisma.project.create({
    data: {
      workspaceId: workspace.id,
      name,
      description: "System project for package-cycle student uploads"
    }
  });
}

function serializeCutVersions(item: {
  id: string;
  title: string;
  projectId?: string;
  currentVersion: Parameters<typeof serializeMedia>[0]["currentVersion"];
  versions?: Array<NonNullable<Parameters<typeof serializeMedia>[0]["currentVersion"]>>;
}) {
  const versions = (item.versions ?? []).filter(Boolean);
  const ordered = versions.length
    ? [...versions].sort((left, right) => right.versionNumber - left.versionNumber)
    : item.currentVersion
      ? [item.currentVersion]
      : [];
  return ordered.map((version) => serializeMedia({ ...item, currentVersion: version }));
}

function serializeMedia(item: {
  id: string;
  title: string;
  projectId?: string;
  currentVersion: {
    id: string;
    versionNumber: number;
    status: MediaStatus;
    approvalStatus?: string | null;
    bunnyVideoId?: string | null;
    storageProvider?: string | null;
    nasPath?: string | null;
  } | null;
}) {
  const { rollKind, displayTitle } = parseRollTitle(item.title);
  return {
    id: item.id,
    title: displayTitle,
    rollKind,
    projectId: item.projectId ?? null,
    versionId: item.currentVersion?.id ?? null,
    versionNumber: item.currentVersion?.versionNumber ?? 1,
    status: item.currentVersion?.status ?? "UPLOADING",
    approvalStatus: item.currentVersion?.approvalStatus ?? "IN_REVIEW",
    approvedInStage: null as 1 | 2 | 3 | null,
    thumbnailUrl: null as string | null,
    playbackUrl: null as string | null,
    commentCount: 0,
    isNew: false,
    version: item.currentVersion
      ? {
          bunnyVideoId: item.currentVersion.bunnyVideoId ?? "",
          storageProvider: item.currentVersion.storageProvider,
          nasPath: item.currentVersion.nasPath,
          status: item.currentVersion.status
        }
      : null
  };
}

async function hydrateMediaCards(
  items: Array<ReturnType<typeof serializeMedia>>
): Promise<
  Array<
    Omit<ReturnType<typeof serializeMedia>, "version"> & {
      thumbnailUrl: string | null;
      playbackUrl: string | null;
      commentCount: number;
    }
  >
> {
  // One Drive mint per video (resolveCardMediaUrls), at most three at once.
  return mapWithLimit(items, 3, async (item) => {
    const { thumbnailUrl, playbackUrl } = item.version
      ? await resolveCardMediaUrls(item.version)
      : { thumbnailUrl: null, playbackUrl: null };
    return {
      id: item.id,
      title: item.title,
      rollKind: item.rollKind,
      projectId: item.projectId,
      versionId: item.versionId,
      versionNumber: item.versionNumber,
      status: item.status,
      approvalStatus: item.approvalStatus,
      approvedInStage: item.approvedInStage,
      thumbnailUrl,
      playbackUrl,
      commentCount: item.commentCount,
      isNew: item.isNew
    };
  });
}

export type FinalCutMemberGrade = {
  userId: string;
  name: string | null;
  email: string | null;
  myQuality: number | null;
  myEffort: number | null;
  /** Scored 75%+ earlier; keeps that grade while the group revises for someone else. */
  locked: boolean;
  complete: boolean;
  pendingCount: number;
  qualityAverage: number | null;
  effortAverage: number | null;
  average: number | null;
  afterRevisionCap: number | null;
  revisionCapped: boolean;
  officialPoints: number | null;
  revisionCount: number;
  secondRevisionEligible: boolean;
  daysLate: number;
  /** Penalty that applies: the exec override when set, otherwise the automatic one. */
  penaltyMultiplier: number;
  automaticPenaltyMultiplier: number;
  /** Exec override percent; null = automatic. */
  latePenaltyPercent: number | null;
  /** What each executive producer gave this member; null parts = not scored yet. */
  graderScores: Array<{ userId: string; name: string; required: boolean; quality: number | null; effort: number | null }>;
};

export type FinalCutGradePanel = {
  canGrade: boolean;
  /** Every member is graded (or locked). */
  complete: boolean;
  viewerUserId: string;
  deadlineAt: string | null;
  turnedInAt: string | null;
  extensionDays: number;
  daysLate: number;
  penaltyMultiplier: number;
  blocksSecondRevision: boolean;
  /** At least one member can take a second revision. */
  secondRevisionEligible: boolean;
  feedback: string;
  published: boolean;
  publishedAt: string | null;
  members: FinalCutMemberGrade[];
  graders: Array<{
    userId: string;
    name: string | null;
    email: string | null;
    required: boolean;
    scoredCount: number;
  }>;
};

export async function loadFinalCutGradePanel(input: {
  rowId: string;
  role: PlatformRole | null;
  userId: string;
}): Promise<FinalCutGradePanel> {
  const [graders, scores, row, classPolicy] = await Promise.all([
    loadRequiredFinalCutGraders(),
    prisma.packageFinalCutScore.findMany({
      where: { rowId: input.rowId },
      include: { grader: { select: { id: true, name: true, nickname: true, email: true } } }
    }),
    prisma.packageProgressRow.findUnique({
      where: { id: input.rowId },
      select: {
        cycleNumber: true,
        extension: true,
        finalCutMediaItem: { select: { createdAt: true } },
        extensionRequests: { where: { status: "APPROVED" }, select: { requestedDays: true, grantedDays: true, grantedUserIds: true } },
        members: {
          orderBy: { createdAt: "asc" },
          select: {
            userId: true,
            latePenaltyPercent: true,
            user: { select: { id: true, name: true, nickname: true, email: true } }
          }
        }
      }
    }),
    getClassPolicy()
  ]);
  const members = row?.members ?? [];
  const memberIds = members.map((member) => member.userId);
  const [cycle, grades] = row
    ? await Promise.all([
        prisma.packageCycle.findUnique({
          where: { cycleNumber: row.cycleNumber },
          select: { finalCutDate: true }
        }),
        prisma.packageGrade.findMany({
          where: { cycleNumber: row.cycleNumber, userId: { in: memberIds } },
          select: {
            userId: true,
            revisionCount: true,
            awardedFinalCutPoints: true,
            finalCutPoints: true,
            turnedInDate: true,
            feedback: true,
            publishedAt: true
          }
        })
      ])
    : [null, []];
  const gradeByMember = new Map(grades.map((grade) => [grade.userId, grade]));
  const latestPublishedAt = grades.reduce<Date | null>((latest, entry) => {
    if (!entry.publishedAt) return latest;
    if (!latest || entry.publishedAt > latest) return entry.publishedAt;
    return latest;
  }, null);

  const requiredGraderIds = graders.map((grader) => grader.userId);
  const legacyComplete = legacyGroupGradeComplete({ requiredGraderIds, scores });
  // Group panel shows the most days any member has; each member row uses their own total.
  const extensionDays = approvedExtensionDaysFor(row);
  const deadline = effectiveDeadline(cycle?.finalCutDate ?? null, extensionDays);
  const turnedIn =
    grades.find((grade) => grade.turnedInDate)?.turnedInDate ??
    (row?.finalCutMediaItem ? uploadTurnInDate(row.finalCutMediaItem.createdAt, cycle?.finalCutDate ?? null) : null);
  const uploadedAt = row?.finalCutMediaItem?.createdAt ?? null;
  const grading = classPolicy.grading;
  const penalty = calculateLatePenalty(deadline, turnedIn, uploadedAt, grading.late);

  const graderNames = [
    ...graders.map((grader) => ({
      userId: grader.userId,
      name: userDisplayName(grader) || grader.name || "Executive producer",
      required: true
    })),
    ...[
      ...new Map(
        scores.filter((score) => score.memberUserId !== null).map((score) => [score.graderUserId, score.grader])
      ).entries()
    ]
      .filter(([userId]) => !requiredGraderIds.includes(userId))
      .map(([userId, grader]) => ({ userId, name: userDisplayName(grader) || grader.name || "Producer", required: false }))
  ];

  const memberGrades: FinalCutMemberGrade[] = members.map((member) => {
    const grade = gradeByMember.get(member.userId);
    const status = memberGradeStatus({ requiredGraderIds, scores, memberUserId: member.userId });
    const mine = scores.find(
      (score) => score.graderUserId === input.userId && score.memberUserId === member.userId
    );
    const revisionCount = grade?.revisionCount ?? 0;
    const awarded = grade?.awardedFinalCutPoints ?? null;
    const memberPenalty = calculateLatePenalty(
      effectiveDeadline(cycle?.finalCutDate ?? null, approvedExtensionDaysFor(row, member.userId)),
      turnedIn,
      uploadedAt,
      grading.late
    );
    const penaltyMultiplier = memberLatePenaltyMultiplier(memberPenalty, member.latePenaltyPercent);
    const preview = previewFinalCutOfficial({
      average: status.average,
      revisionCount: revisionCount > 0 ? revisionCount : 1,
      penaltyMultiplier
    }, grading);
    return {
      userId: member.userId,
      name: userDisplayName(member.user) || member.user.name,
      email: member.user.email,
      myQuality: mine?.qualityPoints ?? null,
      myEffort: mine?.effortPoints ?? null,
      locked: memberGradeLocked({
        awardedPoints: awarded,
        revisionCount,
        scoresComplete: status.complete || legacyComplete
      }, grading),
      complete: status.complete,
      pendingCount: status.pendingIds.length,
      qualityAverage: status.qualityAverage,
      effortAverage: status.effortAverage,
      average: status.average,
      afterRevisionCap: preview.afterRevisionCap,
      revisionCapped: preview.revisionCapped,
      officialPoints: grade?.finalCutPoints != null && awarded != null ? grade.finalCutPoints : preview.official,
      revisionCount,
      secondRevisionEligible: isEligibleForSecondRevision(awarded ?? status.average, revisionCount, grading),
      daysLate: memberPenalty.daysLate,
      penaltyMultiplier,
      automaticPenaltyMultiplier: memberPenalty.penaltyMultiplier,
      latePenaltyPercent: member.latePenaltyPercent,
      graderScores: graderNames.map((grader) => {
        const score = scores.find(
          (entry) => entry.graderUserId === grader.userId && entry.memberUserId === member.userId
        );
        return {
          userId: grader.userId,
          name: grader.name,
          required: grader.required,
          quality: score?.qualityPoints ?? null,
          effort: score?.effortPoints ?? null
        };
      })
    };
  });

  const scoredCountByGrader = new Map<string, number>();
  for (const score of scores) {
    if (score.memberUserId === null || !memberIds.includes(score.memberUserId)) continue;
    scoredCountByGrader.set(score.graderUserId, (scoredCountByGrader.get(score.graderUserId) ?? 0) + 1);
  }
  const requiredIds = new Set(requiredGraderIds);
  const extras = new Map(
    scores
      .filter((score) => score.memberUserId !== null && !requiredIds.has(score.graderUserId))
      .map((score) => [score.graderUserId, score.grader])
  );

  return {
    canGrade: canGradeFinalCut(input.role),
    complete: memberGrades.length > 0 && memberGrades.every((member) => member.complete || member.locked),
    viewerUserId: input.userId,
    deadlineAt: deadline?.toISOString() ?? null,
    turnedInAt: turnedIn?.toISOString() ?? null,
    extensionDays,
    daysLate: penalty.daysLate,
    penaltyMultiplier: penalty.penaltyMultiplier,
    blocksSecondRevision: penalty.blocksSecondRevision,
    secondRevisionEligible: memberGrades.some((member) => member.secondRevisionEligible),
    feedback: sharedGradeFeedback(grades),
    published: cycleGradesArePublished(grades, memberIds),
    publishedAt: latestPublishedAt?.toISOString() ?? null,
    members: memberGrades,
    graders: [
      ...graders.map((grader) => ({
        userId: grader.userId,
        name: userDisplayName(grader) || grader.name,
        email: grader.email,
        required: true,
        scoredCount: scoredCountByGrader.get(grader.userId) ?? 0
      })),
      ...[...extras.entries()].map(([userId, grader]) => ({
        userId,
        name: userDisplayName(grader) || grader.name,
        email: grader.email,
        required: false,
        scoredCount: scoredCountByGrader.get(userId) ?? 0
      }))
    ]
  };
}

export async function loadStudentNavGates(userId: string) {
  const { cycleNumber, choices: cycleChoices } = await resolveStudentCycleChoice(userId);
  const locked = { "a-roll": false, "initial-cut": false, "final-cut": false };
  const [unread, row] = await Promise.all([
    loadStageCommentUnread(userId, cycleNumber),
    prisma.packageProgressRow.findFirst({
      where: { cycleNumber, members: { some: { userId } } },
      select: {
        proofOfContact: true,
        aRollBRoll: true,
        initialCut: true,
        awaitingRevisedInitialCut: true,
        initialCutMediaItemId: true,
        initialCutMediaItem: { select: { currentVersion: { select: { approvalStatus: true } } } },
        finalCutMediaItemId: true,
        brainstormDocUrl: true,
        queuedForAirAt: true,
        notForAirAt: true,
        approval: {
          select: {
            stage: true,
            controversial: true,
            signoffs: { select: { userId: true, stage: true, approved: true } }
          }
        },
        _count: { select: { proofOfContacts: true } },
        proofOfContacts: { select: { updatedAt: true } },
        stageMedia: {
          where: { stage: "a-roll" },
          select: { id: true, createdAt: true },
          orderBy: { createdAt: "desc" },
          take: 1
        },
        stageComments: {
          where: {
            stage: { in: ["brainstorming", "a-roll"] },
            NOT: { body: { startsWith: APPROVAL_COMMENT_PREFIX } }
          },
          select: { stage: true, createdAt: true },
          orderBy: { createdAt: "desc" },
          distinct: ["stage"]
        }
      }
    })
  ]);
  if (!row) {
    return {
      cycleNumber,
      cycleChoices,
      hasRow: false,
      unlocked: locked,
      statuses: allCycleStageStatuses(emptyCycleStageStatusInput()),
      unread
    };
  }
  const approvalStage = row.approval?.stage ?? "DRAFT";
  const remainingExecutiveSignoffs = remainingFromApproval(row.approval, (await getClassPolicy()).grading.packages);
  const approval = { stage: approvalStage };
  const statusInput = {
    proofOfContact: row.proofOfContact,
    proofCount: row._count.proofOfContacts,
    brainstormDocUrl: row.brainstormDocUrl,
    aRollBRoll: row.aRollBRoll,
    aRollHasMedia: row.stageMedia.length > 0,
    ...earlyStageNeedsChanges(row),
    initialCut: row.initialCut,
    initialCutHasMedia: Boolean(row.initialCutMediaItemId),
    awaitingRevisedInitialCut: row.awaitingRevisedInitialCut,
    initialCutNeedsRevisions: row.initialCutMediaItem?.currentVersion?.approvalStatus === "NEEDS_CHANGES",
    approvalStage,
    finalCutHasMedia: Boolean(row.finalCutMediaItemId),
    queuedForAir: Boolean(row.queuedForAirAt),
    notForAir: Boolean(row.notForAirAt)
  };
  return {
    cycleNumber,
    cycleChoices,
    hasRow: true,
    unlocked: {
      "a-roll": studentStageUnlocked("a-roll", row, approval),
      "initial-cut": studentStageUnlocked("initial-cut", row, approval),
      "final-cut": studentStageUnlocked("final-cut", row, approval)
    },
    statuses: allCycleStageStatuses(statusInput),
    remainingExecutiveSignoffs,
    unread
  };
}

/** The caller's email when given, else the stored one. */
async function loadViewerEmail(input: { userId: string; email?: string | null }) {
  if (input.email !== undefined) return input.email;
  const user = await prisma.user.findUnique({ where: { id: input.userId }, select: { email: true } });
  return user?.email ?? null;
}

export async function loadCycleStageView(input: {
  userId: string;
  /** May be a pending lookup: it then runs alongside the row read. */
  role: PlatformRole | null | Promise<PlatformRole | null>;
  /** The viewer's email when the caller has it (saves a user read for the Initial Cut approval). */
  email?: string | null;
  slug: CycleStageSlug;
  rowId?: string | null;
  cycleNumber?: number | null;
  reviewStage?: 1 | 2 | 3 | null;
  /** Finishing an upload that started before the semester's last turn-in day closed. */
  ignoreTurnInCutoff?: boolean;
}) {
  const [role, row] = await Promise.all([
    input.role,
    input.rowId
      ? prisma.packageProgressRow.findUnique({ where: { id: input.rowId }, include: STAGE_ROW_INCLUDE })
      : loadStudentStageRow(input.userId, input.cycleNumber)
  ]);
  const platformProducer = hasPlatformRole(role, "ASSOCIATE_PRODUCER");

  if (!row) {
    return {
      empty: true as const,
      slug: input.slug,
      isProducer: platformProducer,
      canUpload: false,
      canComment: platformProducer
    };
  }

  const isMember = row.members.some((member) => member.userId === input.userId);
  if (!platformProducer && !isMember) {
    throw new Error("FORBIDDEN");
  }

  // Student cycle URLs (no rowId) treat an associate who is on the roster as a student.
  // Associates only get producer tools on packages they are assigned to — never their own.
  const isProducer =
    Boolean(input.rowId) && producerMayActOnPackage(role, input.userId, row);
  const approvalStage = row.approval?.stage ?? "DRAFT";
  const unlocked = isProducer || studentStageUnlocked(input.slug, row, { stage: approvalStage });
  const memberIds = row.members.map((member) => member.userId);

  const rawMedia =
    input.slug === "a-roll"
      ? row.stageMedia.map((link) => serializeMedia(link.mediaItem))
      : input.slug === "initial-cut" && row.initialCutMediaItem
        ? serializeCutVersions(row.initialCutMediaItem).filter((item) => {
            if (!input.reviewStage || !row.initialCutMediaItem) return true;
            const kept = new Set(
              versionsForReviewStage(
                row.initialCutMediaItem.versions ?? [],
                row.approval?.signoffs ?? [],
                input.reviewStage,
                row.approval?.stage
              ).map((version) => version.id)
            );
            return item.versionId ? kept.has(item.versionId) : false;
          })
        : input.slug === "final-cut" && row.finalCutMediaItem
          ? [serializeMedia(row.finalCutMediaItem)]
          : [];
  const reviewVersionIds = rawMedia.map((item) => item.versionId).filter((id): id is string => Boolean(id));
  // These reads only depend on `row` (and the role), so run them together instead of one after another.
  const [existingGrades, stageNotes, reviewComments, media, finalCutGrade, packageOfCyclePanel, cutApproval, awardReleased] = await Promise.all([
    input.slug === "final-cut"
      ? prisma.packageGrade.findMany({
          where: {
            cycleNumber: row.cycleNumber,
            userId: { in: memberIds },
            awardedFinalCutPoints: { not: null }
          },
          select: { awardedFinalCutPoints: true, revisionCount: true }
        })
      : [],
    input.slug === "a-roll" || rawMedia.length > 0
      ? prisma.packageStageComment.findMany({
          where: { rowId: row.id, stage: input.slug },
          select: { body: true, createdAt: true }
        })
      : [],
    input.slug === "initial-cut" && reviewVersionIds.length > 0
      ? prisma.reviewComment.groupBy({
          by: ["mediaVersionId"],
          where: { mediaVersionId: { in: reviewVersionIds } },
          _count: { _all: true }
        })
      : null,
    hydrateMediaCards(rawMedia),
    input.slug === "final-cut" && isProducer
      ? loadFinalCutGradePanel({ rowId: row.id, role, userId: input.userId })
      : null,
    input.slug === "final-cut" && isProducer && row.finalCutMediaItemId
      ? loadPackageOfCyclePanel({ rowId: row.id, userId: input.userId, role })
      : null,
    isProducer && input.slug === "initial-cut"
      ? loadViewerEmail(input).then((email) => loadApprovalView(row.id, { userId: input.userId, role, email }))
      : null,
    row.packageOfCycleAt && !canGradeFinalCut(role) ? packageOfCycleReleased(row.cycleNumber) : true
  ]);
  // Before an executive releases the cycle, only the graders see the award (members, APs and the banner wait).
  const showAward = canGradeFinalCut(role) || awardReleased;
  const packageOfCycle = showAward ? packageOfCyclePanel : null;
  const grading = (await getClassPolicy()).grading;
  const secondRevision = groupAllowsSecondFinalCut(existingGrades, grading);
  const reopened =
    input.slug === "final-cut" &&
    finalCutReopened({
      hasFinalCut: Boolean(row.finalCutMediaItemId),
      resubmitAllowed: row.finalCutResubmitAllowed,
      secondRevision
    });
  const allowSecondFinalCut = secondRevision || reopened;
  const rejected = Boolean(row.rejectedAt);
  const stageOpenForUpload =
    !rejected &&
    isMember &&
    studentCanUpload(input.slug, row, { stage: approvalStage }, { allowSecondFinalCut }) &&
    (input.slug !== "initial-cut" || approvalStage !== "APPROVED");
  // Admin → School years: after the semester's last turn-in day, members cannot start new uploads,
  // unless Admin → Overview reopened turn-in for this package.
  const workTurnInClosedAfter =
    stageOpenForUpload && !input.ignoreTurnInCutoff && !turnInReopenedFor(row, new Date())
      ? await getWorkTurnInClosedAfter()
      : null;
  const canUpload = stageOpenForUpload && !workTurnInClosedAfter;
  // Once the group picks a frame, the Final Cut tile shows it instead of Drive's first-second frame.
  const finalCutCard = input.slug === "final-cut" ? media[0] : undefined;
  if (finalCutCard?.versionId && finalCutCard.versionId === row.finalCutThumbnailVersionId) {
    const chosenPoster = await resolveChosenPosterUrl(row.finalCutMediaItem?.currentVersion?.nasPath);
    if (chosenPoster) finalCutCard.thumbnailUrl = chosenPoster;
  }
  // Counts and "new" flags go on the hydrated cards (same order and ids as rawMedia).
  if (media.length > 0) {
    const countByClip = new Map<string, number>();
    for (const note of stageNotes) {
      const clipId = parseClipComment(note.body).mediaItemId;
      if (!clipId) continue;
      countByClip.set(clipId, (countByClip.get(clipId) ?? 0) + 1);
    }
    for (const item of media) {
      item.commentCount = countByClip.get(item.id) ?? 0;
    }
  }
  const revisionNotes = stageNotes.filter((note) => !isApprovalComment(note.body));
  const latestFeedbackAt = revisionNotes.reduce<Date | null>((latest, note) => {
    if (!latest || note.createdAt > latest) return note.createdAt;
    return latest;
  }, null);
  const latestFootageAt = row.stageMedia.reduce<Date | null>((latest, link) => {
    if (!latest || link.createdAt > latest) return link.createdAt;
    return latest;
  }, null);
  const aRollNeedsChanges =
    input.slug === "a-roll" &&
    stageFeedbackNeedsChanges(row.aRollBRoll, revisionNotes.length > 0, latestFeedbackAt, latestFootageAt);
  if (input.slug === "a-roll" && isProducer) {
    const uploadedAtById = new Map(row.stageMedia.map((link) => [link.mediaItem.id, link.createdAt]));
    for (const item of media) {
      item.isNew = aRollUploadIsNew(row.aRollBRoll, latestFeedbackAt, uploadedAtById.get(item.id) ?? null);
    }
  }
  if (reviewComments) {
    const countByVersion = new Map(reviewComments.map((row) => [row.mediaVersionId, row._count._all]));
    for (const item of media) {
      if (!item.versionId) continue;
      item.commentCount = countByVersion.get(item.versionId) ?? 0;
    }
  }
  if (input.slug === "initial-cut") {
    const cutVersions = row.initialCutMediaItem?.versions ?? [];
    const signoffs = row.approval?.signoffs ?? [];
    for (const item of media) {
      item.title = initialCutVersionTitle(item.versionNumber);
      item.approvedInStage = item.versionId
        ? versionApprovedInStage(item.versionId, cutVersions, signoffs)
        : null;
    }
  }
  if (input.slug === "a-roll") {
    media.sort((left, right) => {
      const rank = (kind: "a-roll" | "b-roll" | null) => (kind === "a-roll" ? 0 : kind === "b-roll" ? 1 : 2);
      return rank(left.rollKind) - rank(right.rollKind) || left.title.localeCompare(right.title);
    });
  }

  return {
    empty: false as const,
    slug: input.slug,
    isProducer,
    unlocked,
    canUpload,
    workTurnInClosedAfter,
    allowSecondFinalCut,
    finalCutReopened: reopened,
    canReopenFinalCut:
      input.slug === "final-cut" &&
      Boolean(row.finalCutMediaItemId) &&
      mayReopenFinalCut(role) &&
      !allowSecondFinalCut,
    canComment:
      isProducer && !(input.slug === "initial-cut" && associateReviewClosed(role, approvalStage)),
    cutApproval,
    canApproveAroll: isProducer && input.slug === "a-roll" && !row.aRollBRoll,
    canGradeFinalCut: canGradeFinalCut(role) && !rejected,
    canReject: isProducer && mayRejectPackage(role),
    finalCutGrade,
    packageOfCycle,
    canEditToss: input.slug === "final-cut" && Boolean(row.finalCutMediaItemId) && (isMember || isProducer),
    row: {
      id: row.id,
      cycleNumber: row.cycleNumber,
      groupTopic: row.groupTopic,
      headline: finalCutHeadline(row.finalCutMediaItem),
      toss: row.finalCutToss,
      thumbnailChosen: Boolean(
        row.finalCutThumbnailVersionId && row.finalCutThumbnailVersionId === row.finalCutMediaItem?.currentVersion?.id
      ),
      packageOfCycleAt: showAward ? (row.packageOfCycleAt?.toISOString() ?? null) : null,
      proofOfContact: row.proofOfContact,
      aRollBRoll: row.aRollBRoll,
      aRollNeedsChanges,
      initialCut: row.initialCut,
      finalCut: row.finalCut,
      awaitingRevisedInitialCut: row.awaitingRevisedInitialCut,
      initialCutNeedsRevisions:
        row.initialCutMediaItem?.currentVersion?.approvalStatus === "NEEDS_CHANGES",
      queuedForAirAt: row.queuedForAirAt?.toISOString() ?? null,
      notForAirAt: row.notForAirAt?.toISOString() ?? null,
      rejectedAt: row.rejectedAt?.toISOString() ?? null,
      approvalStage,
      remainingExecutiveSignoffs: remainingFromApproval(row.approval, grading.packages),
      assignedProducer: row.assignedProducer
        ? { id: row.assignedProducer.id, ...labeledUser(row.assignedProducer) }
        : null,
      members: row.members.map((member) => ({
        userId: member.user.id,
        ...labeledUser(member.user)
      }))
    },
    media
  };
}

export async function initCycleStageUpload(input: {
  userId: string;
  role: PlatformRole | null;
  rowId: string;
  slug: CycleStageSlug;
  title: string;
  fileName: string;
  rollKind?: RollKind | null;
}) {
  const view = await loadCycleStageView({
    userId: input.userId,
    role: input.role,
    slug: input.slug,
    rowId: input.rowId
  });
  if (!view.empty && view.workTurnInClosedAfter) {
    throw new Error(workTurnInClosedMessage(view.workTurnInClosedAfter));
  }
  if (view.empty || !view.canUpload) {
    throw new Error("FORBIDDEN");
  }

  const row = await prisma.packageProgressRow.findUniqueOrThrow({
    where: { id: input.rowId },
    include: {
      members: { include: { user: { select: { name: true, nickname: true } } } },
      initialCutMediaItem: {
        include: { versions: { orderBy: { versionNumber: "desc" }, take: 1, select: { versionNumber: true } } }
      },
      finalCutMediaItem: {
        include: { versions: { orderBy: { versionNumber: "desc" }, take: 1, select: { versionNumber: true } } }
      },
      approval: { select: { stage: true } }
    }
  });

  // A reopened Final Cut takes a new version of the same item, like every Initial Cut after the first.
  const reuseMediaItemId =
    input.slug === "initial-cut"
      ? row.initialCutMediaItemId
      : view.finalCutReopened
        ? row.finalCutMediaItemId
        : null;
  const reusedItem = input.slug === "initial-cut" ? row.initialCutMediaItem : row.finalCutMediaItem;

  if (input.slug === "final-cut" && row.finalCutMediaItemId && !view.finalCutReopened) {
    const existingGrades = await prisma.packageGrade.findMany({
      where: {
        cycleNumber: row.cycleNumber,
        userId: { in: row.members.map((member) => member.userId) },
        awardedFinalCutPoints: { not: null }
      },
      select: { awardedFinalCutPoints: true, revisionCount: true }
    });
    if (!groupAllowsSecondFinalCut(existingGrades, (await getClassPolicy()).grading)) {
      throw new Error("CONFLICT");
    }
  }

  const project = await ensureCycleProject(row.cycleNumber);
  const groupName = groupFolderName(
    row.groupTopic,
    row.members.map((member) => lastName(member.user.name))
  );
  if (input.slug === "a-roll" && !isRollKind(input.rollKind)) {
    throw new Error("BAD_REQUEST");
  }
  const rollKind = input.slug === "a-roll" && isRollKind(input.rollKind) ? input.rollKind : null;
  const nextVersion = reuseMediaItemId ? (reusedItem?.versions[0]?.versionNumber ?? 1) + 1 : 1;
  const mediaTitle =
    input.slug === "initial-cut"
      ? initialCutVersionTitle(nextVersion)
      : rollKind
        ? titledWithRollKind(input.title, rollKind)
        : input.title;
  const stageFolder = rollKind
    ? `${CYCLE_STAGE_FOLDERS["a-roll"]}/${rollKindFolder(rollKind)}`
    : CYCLE_STAGE_FOLDERS[input.slug];

  if (reuseMediaItemId) {
    if (input.slug === "initial-cut") {
      const transition = applyInitialCutUpload({
        currentStage: row.approval?.stage ?? "DRAFT",
        awaitingRevisedInitialCut: row.awaitingRevisedInitialCut,
        nextVersionNumber: nextVersion
      });
      if (!transition.ok) {
        throw new Error("CONFLICT");
      }
    }

    if (!isNasStorageEnabled()) {
      throw new Error("BAD_REQUEST");
    }

    const nasPath = buildCycleStageNasPath({
      cycleNumber: row.cycleNumber,
      groupName,
      stageFolder,
      mediaTitle,
      versionNumber: nextVersion,
      fileName: input.fileName
    });
    const nasSession = await nasMintUploadSession(nasPath);
    const version = await prisma.mediaVersion.create({
      data: {
        mediaItemId: reuseMediaItemId,
        versionNumber: nextVersion,
        bunnyVideoId: nasSession.videoId,
        bunnyLibraryId: "nas",
        storageProvider: "NAS",
        nasPath: nasSession.path,
        uploadSignature: nasSession.signature,
        status: "UPLOADING",
        createdById: input.userId
      }
    });
    const folder = await ensureCycleMediaFolder({
      projectId: project.id,
      groupName,
      stageFolder,
      createdById: input.userId
    });
    await prisma.mediaItem.update({
      where: { id: reuseMediaItemId },
      data: { title: mediaTitle, folderId: folder.id }
    });

    return {
      mediaId: reuseMediaItemId,
      versionId: version.id,
      nextVersion,
      upload: nasSession
    };
  }

  if (!isNasStorageEnabled()) {
    throw new Error("BAD_REQUEST");
  }

  const nasPath = buildCycleStageNasPath({
    cycleNumber: row.cycleNumber,
    groupName,
    stageFolder,
    mediaTitle,
    versionNumber: 1,
    fileName: input.fileName
  });
  const nasSession = await nasMintUploadSession(nasPath);

  const folder = await ensureCycleMediaFolder({
    projectId: project.id,
    groupName,
    stageFolder,
    createdById: input.userId
  });

  const created = await prisma.$transaction(async (tx) => {
    const mediaItem = await tx.mediaItem.create({
      data: {
        projectId: project.id,
        title: mediaTitle,
        folderId: folder.id,
        createdById: input.userId
      }
    });
    const version = await tx.mediaVersion.create({
      data: {
        mediaItemId: mediaItem.id,
        versionNumber: 1,
        bunnyVideoId: nasSession.videoId,
        bunnyLibraryId: "nas",
        storageProvider: "NAS",
        nasPath: nasSession.path,
        uploadSignature: nasSession.signature,
        status: "UPLOADING",
        createdById: input.userId
      }
    });
    await tx.mediaItem.update({
      where: { id: mediaItem.id },
      data: { currentVersionId: version.id }
    });
    return { mediaItem, version };
  });

  return {
    mediaId: created.mediaItem.id,
    versionId: created.version.id,
    nextVersion: 1,
    upload: nasSession
  };
}

export async function completeCycleStageUpload(input: {
  userId: string;
  role: PlatformRole | null;
  rowId: string;
  slug: CycleStageSlug;
  mediaId: string;
  versionId: string;
  /** Final Cut only: the anchor toss, saved once the upload finishes. */
  toss?: string;
}) {
  // A retried "complete" (the first response was lost) for a Final Cut already attached is a no-op.
  if (input.slug === "final-cut") {
    const attached = await prisma.packageProgressRow.findFirst({
      where: { id: input.rowId, finalCutMediaItemId: input.mediaId, members: { some: { userId: input.userId } } },
      select: { finalCutMediaItem: { select: { currentVersionId: true } } }
    });
    if (attached?.finalCutMediaItem?.currentVersionId === input.versionId) return;
  }

  // Same gate as init: a member of this row, with this stage open for upload. An upload that
  // started before the last turn-in day closed may still finish.
  const view = await loadCycleStageView({
    userId: input.userId,
    role: input.role,
    slug: input.slug,
    rowId: input.rowId,
    ignoreTurnInCutoff: true
  });
  if (view.empty || !view.canUpload) {
    throw new Error("FORBIDDEN");
  }

  const row = await prisma.packageProgressRow.findUniqueOrThrow({
    where: { id: input.rowId },
    include: { approval: true }
  });
  if (input.slug === "final-cut" && row.finalCutMediaItemId && !view.allowSecondFinalCut) {
    throw new Error("CONFLICT");
  }

  // The version must be one the caller started through init for this row and stage:
  // a new version of the row's Initial Cut or reopened Final Cut, or a new item in this cycle's project.
  const reusedMediaItemId =
    input.slug === "initial-cut"
      ? row.initialCutMediaItemId
      : view.finalCutReopened
        ? row.finalCutMediaItemId
        : null;
  if (reusedMediaItemId && input.mediaId !== reusedMediaItemId) {
    throw new Error("NOT_FOUND");
  }
  const version = await prisma.mediaVersion.findFirst({
    where: {
      id: input.versionId,
      mediaItemId: input.mediaId,
      createdById: input.userId,
      ...(reusedMediaItemId
        ? {}
        : {
            versionNumber: 1,
            mediaItem: {
              createdById: input.userId,
              deletedAt: null,
              project: { name: `Cycle ${row.cycleNumber}` }
            }
          })
    }
  });
  if (!version) {
    throw new Error("NOT_FOUND");
  }

  await prisma.mediaVersion.update({
    where: { id: version.id },
    data: { status: MediaStatus.READY, storageSyncedAt: new Date() }
  });
  await prisma.mediaItem.update({
    where: { id: input.mediaId },
    data: {
      currentVersionId: version.id,
      ...(input.slug === "initial-cut" ? { title: initialCutVersionTitle(version.versionNumber) } : {})
    }
  });

  if (input.slug === "a-roll") {
    await prisma.packageStageMedia.upsert({
      where: { rowId_mediaItemId: { rowId: row.id, mediaItemId: input.mediaId } },
      create: { rowId: row.id, stage: "a-roll", mediaItemId: input.mediaId },
      update: {}
    });
    await recordAssociateReviewHistory({ rowId: row.id, stage: "a-roll", kind: "ready", actorId: input.userId, mediaVersionId: version.id });
    afterResponse("notifyARollUploaded", () => notifyARollUploaded(row.id));
    return;
  }

  if (input.slug === "final-cut") {
    const replacing = Boolean(row.finalCutMediaItemId);
    await prisma.packageProgressRow.update({
      where: { id: row.id },
      data: {
        finalCutMediaItemId: input.mediaId,
        finalCut: true,
        finalCutResubmitAllowed: false,
        ...(input.toss !== undefined ? { finalCutToss: normalizeToss(input.toss) } : {})
      }
    });
    // A reopened cut keeps its scores (executives edit them); a second revision is scored afresh.
    if (replacing && !view.finalCutReopened) {
      await prisma.packageFinalCutScore.deleteMany({ where: { rowId: row.id } });
    }
    afterResponse("notifyFinalCutUploaded", () => notifyFinalCutUploaded(row.id));
    return;
  }

  const [approval, skipAdviserReview] = await Promise.all([getOrCreateApproval(row.id), getSkipAdviserReview()]);
  const transition = applyInitialCutUpload({
    currentStage: approval.stage,
    awaitingRevisedInitialCut: row.awaitingRevisedInitialCut,
    nextVersionNumber: version.versionNumber,
    skipAdviserReview
  });
  if (!transition.ok) {
    throw new Error("CONFLICT");
  }
  if (version.versionNumber === 1) {
    await recordAssociateReviewHistory({ rowId: row.id, stage: "initial-cut", kind: "ready", actorId: input.userId, mediaVersionId: version.id });
  }

  await prisma.packageProgressRow.update({
    where: { id: row.id },
    data: {
      initialCutMediaItemId: input.mediaId,
      initialCut: true,
      awaitingRevisedInitialCut: transition.clearAwaiting ? false : row.awaitingRevisedInitialCut,
      revisedInitialCut: version.versionNumber >= 2 ? true : row.revisedInitialCut
    }
  });

  if (approval.stage === "DRAFT" || approval.stage !== transition.nextStage) {
    if (approval.stage === "DRAFT") {
      await prisma.packageApprovalSignoff.deleteMany({ where: { approvalId: approval.id } });
    }
    await prisma.packageApproval.update({
      where: { id: approval.id },
      data: { stage: transition.nextStage }
    });
  }

  const reviewEmail = transition.email;
  if (reviewEmail) {
    afterResponse("notifyPackageReview", () =>
      notifyPackageReview({
        progressRowId: row.id,
        kind: reviewEmail,
        mediaVersionId: version.id
      })
    );
  }
}

export async function saveFinalCutGrade(input: {
  rowId: string;
  graderUserId: string;
  role: PlatformRole | null;
  scores: Array<{ memberUserId: string; qualityPoints: number; effortPoints: number }>;
  turnedInDate?: Date | null;
}) {
  if (!isExecutiveProducer(input.role)) {
    throw new Error("FORBIDDEN");
  }
  await assertGradesUnlocked();

  const row = await prisma.packageProgressRow.findUniqueOrThrow({
    where: { id: input.rowId },
    include: {
      members: { select: { userId: true, latePenaltyPercent: true } },
      finalCutMediaItem: { select: { createdAt: true } },
      extensionRequests: { where: { status: "APPROVED" }, select: { requestedDays: true, grantedDays: true, grantedUserIds: true } }
    }
  });
  if (row.rejectedAt) {
    throw new Error("This package was rejected, so its Final Cut is 0. Un-reject it to grade it.");
  }
  const memberIds = row.members.map((member) => member.userId);
  if (input.scores.some((score) => !memberIds.includes(score.memberUserId))) {
    throw new Error("BAD_REQUEST");
  }

  const [requiredGraders, scoresBefore, cycle, existingGrades] = await Promise.all([
    loadRequiredFinalCutGraders(),
    prisma.packageFinalCutScore.findMany({
      where: { rowId: row.id },
      select: { graderUserId: true, memberUserId: true, points: true, qualityPoints: true, effortPoints: true }
    }),
    prisma.packageCycle.findUnique({
      where: { cycleNumber: row.cycleNumber },
      select: { finalCutDate: true }
    }),
    prisma.packageGrade.findMany({
      where: { cycleNumber: row.cycleNumber, userId: { in: memberIds } },
      select: { userId: true, awardedFinalCutPoints: true, revisionCount: true }
    })
  ]);

  const requiredGraderIds = requiredGraders.map((grader) => grader.userId);
  const legacyComplete = legacyGroupGradeComplete({ requiredGraderIds, scores: scoresBefore });
  const gradeByMember = new Map(existingGrades.map((grade) => [grade.userId, grade]));
  const scoresWereComplete = (memberUserId: string) =>
    legacyComplete || memberGradeStatus({ requiredGraderIds, scores: scoresBefore, memberUserId }).complete;
  const grading = (await getClassPolicy()).grading;
  // Members who already scored 75%+ (the revision cap) keep that grade while the group revises for someone else.
  const entries = input.scores
    .filter((score) => {
      const grade = gradeByMember.get(score.memberUserId);
      return !memberGradeLocked({
        awardedPoints: grade?.awardedFinalCutPoints ?? null,
        revisionCount: grade?.revisionCount ?? 0,
        scoresComplete: scoresWereComplete(score.memberUserId)
      }, grading);
    })
    .map((score) => {
      const qualityPoints = clampFinalCutPart(score.qualityPoints, grading);
      const effortPoints = clampFinalCutPart(score.effortPoints, grading);
      return { memberUserId: score.memberUserId, qualityPoints, effortPoints, points: roundToTenth(qualityPoints + effortPoints) };
    });

  await prisma.$transaction(
    entries.map((entry) =>
      prisma.packageFinalCutScore.upsert({
        where: {
          rowId_graderUserId_memberUserId: {
            rowId: row.id,
            graderUserId: input.graderUserId,
            memberUserId: entry.memberUserId
          }
        },
        create: { rowId: row.id, graderUserId: input.graderUserId, ...entry },
        update: entry
      })
    )
  );

  // Re-read so a score another executive saved meanwhile still completes the average.
  const scoresAfter = await prisma.packageFinalCutScore.findMany({
    where: { rowId: row.id },
    select: { graderUserId: true, memberUserId: true, points: true, qualityPoints: true, effortPoints: true }
  });
  const turnedIn =
    input.turnedInDate ?? uploadTurnInDate(row.finalCutMediaItem?.createdAt ?? new Date(), cycle?.finalCutDate ?? null);
  const gradeWrites = entries.flatMap((entry) => {
    const status = memberGradeStatus({ requiredGraderIds, scores: scoresAfter, memberUserId: entry.memberUserId });
    if (!status.complete || status.average === null) return [];
    const existing = gradeByMember.get(entry.memberUserId);
    const revisionCount = nextMemberRevisionCount({
      alreadyGraded: existing?.awardedFinalCutPoints != null,
      revisionCount: existing?.revisionCount ?? 0,
      scoresWereComplete: scoresWereComplete(entry.memberUserId)
    });
    const awarded = capAwardedForRevision(status.average, revisionCount, grading);
    // Extensions can cover only some members, so the late penalty is per member.
    const deadline = effectiveDeadline(cycle?.finalCutDate ?? null, approvedExtensionDaysFor(row, entry.memberUserId));
    const penalty = calculateLatePenalty(deadline, turnedIn, row.finalCutMediaItem?.createdAt, grading.late);
    const override = row.members.find((member) => member.userId === entry.memberUserId)?.latePenaltyPercent;
    const data = {
      awardedFinalCutPoints: awarded,
      finalCutPoints: officialFinalCutPoints(awarded, memberLatePenaltyMultiplier(penalty, override)),
      revisionCount,
      turnedInDate: turnedIn
    };
    return [
      prisma.packageGrade.upsert({
        where: { cycleNumber_userId: { cycleNumber: row.cycleNumber, userId: entry.memberUserId } },
        create: { cycleNumber: row.cycleNumber, userId: entry.memberUserId, ...data },
        update: data
      })
    ];
  });
  if (gradeWrites.length > 0) {
    await prisma.$transaction(gradeWrites);
  }

  const panel = await loadFinalCutGradePanel({
    rowId: row.id,
    role: input.role,
    userId: input.graderUserId
  });
  return { ...panel, savedCount: entries.length, gradedCount: gradeWrites.length };
}

function requireProducer(role: PlatformRole | null) {
  if (!hasPlatformRole(role, "ASSOCIATE_PRODUCER")) {
    throw new Error("FORBIDDEN");
  }
}

/** Loads the row's members for grading; only a producer who may act on this package gets them. */
async function loadProgressMembers(rowId: string, actor: { role: PlatformRole | null; userId: string }) {
  const row = await prisma.packageProgressRow.findUnique({
    where: { id: rowId },
    select: {
      id: true,
      cycleNumber: true,
      assignedProducerUserId: true,
      members: {
        select: {
          userId: true,
          user: {
            select: {
              id: true,
              email: true,
              notificationPreference: {
                select: {
                  emailEnabled: true,
                  notificationEmail: true,
                  emailGradesEnabled: true
                }
              }
            }
          }
        }
      }
    }
  });
  if (!row) throw new Error("NOT_FOUND");
  if (!producerMayActOnPackage(actor.role, actor.userId, row)) {
    throw new Error("FORBIDDEN");
  }
  if (row.members.length === 0) {
    throw new Error("This package has no members to grade.");
  }
  return row;
}

function notifyMembersGradesPublished(input: {
  members: Array<{
    email: string | null;
    notificationPreference: {
      emailEnabled: boolean;
      notificationEmail: string | null;
      emailGradesEnabled: boolean;
    } | null;
  }>;
  cycleNumber: number;
  totalPoints: number;
  percentage: number;
  maxPoints: number;
}) {
  const baseUrl = process.env.APP_BASE_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "";
  const gradeUrl = baseUrl ? `${baseUrl.replace(/\/+$/, "")}/grades` : "/grades";
  const recipients = input.members.flatMap((member) => {
    const preference = member.notificationPreference;
    if (!preference?.emailEnabled || !preference.emailGradesEnabled) return [];
    const email = preference.notificationEmail ?? member.email;
    return email ? [email] : [];
  });
  if (recipients.length === 0) return;
  afterResponse("sendGradeEmails", () =>
    sendGradeEmails({
      recipients,
      cycleNumber: input.cycleNumber,
      totalPoints: input.totalPoints,
      percentage: input.percentage,
      maxPoints: input.maxPoints,
      gradeUrl,
      mode: "published"
    })
  );
}

export async function savePackageCycleGradeFeedback(input: {
  rowId: string;
  role: PlatformRole | null;
  userId: string;
  feedback: string;
  /** Grading session autosave: refuse (CONFLICT) once any member's grade is published. */
  onlyIfUnpublished?: boolean;
}) {
  requireProducer(input.role);
  await assertGradesUnlocked();
  const feedback = normalizeCycleGradeFeedback(input.feedback);
  const row = await loadProgressMembers(input.rowId, input);
  if (input.onlyIfUnpublished) {
    const published = await prisma.packageGrade.count({
      where: {
        cycleNumber: row.cycleNumber,
        userId: { in: row.members.map((member) => member.userId) },
        publishedAt: { not: null }
      }
    });
    if (published > 0) throw new Error("CONFLICT");
  }

  await prisma.$transaction(
    row.members.map((member) =>
      prisma.packageGrade.upsert({
        where: { cycleNumber_userId: { cycleNumber: row.cycleNumber, userId: member.userId } },
        create: { cycleNumber: row.cycleNumber, userId: member.userId, feedback },
        update: { feedback }
      })
    )
  );

  const grades = await prisma.packageGrade.findMany({
    where: { cycleNumber: row.cycleNumber, userId: { in: row.members.map((member) => member.userId) } },
    select: { userId: true, feedback: true, publishedAt: true }
  });

  return {
    feedback,
    published: cycleGradesArePublished(grades, row.members.map((member) => member.userId)),
    publishedAt: grades.find((grade) => grade.publishedAt)?.publishedAt?.toISOString() ?? null
  };
}

export async function publishPackageCycleGrades(input: {
  rowId: string;
  role: PlatformRole | null;
  userId: string;
  feedback?: string;
}) {
  requireProducer(input.role);
  await assertGradesUnlocked();
  const row = await loadProgressMembers(input.rowId, input);
  const memberIds = row.members.map((member) => member.userId);
  const existing = await prisma.packageGrade.findMany({
    where: { cycleNumber: row.cycleNumber, userId: { in: memberIds } }
  });
  const existingByUser = new Map(existing.map((grade) => [grade.userId, grade]));
  const nextFeedback =
    input.feedback !== undefined ? normalizeCycleGradeFeedback(input.feedback) : sharedGradeFeedback(existing);
  const publishedAt = new Date();
  const newlyPublishedUserIds: string[] = [];

  await prisma.$transaction(async (tx) => {
    for (const member of row.members) {
      const prev = existingByUser.get(member.userId);
      const alreadyPublished = Boolean(prev?.publishedAt);
      const saved = await tx.packageGrade.upsert({
        where: { cycleNumber_userId: { cycleNumber: row.cycleNumber, userId: member.userId } },
        create: {
          cycleNumber: row.cycleNumber,
          userId: member.userId,
          feedback: nextFeedback,
          publishedAt
        },
        update: {
          ...(input.feedback !== undefined ? { feedback: nextFeedback } : {}),
          ...(alreadyPublished ? {} : { publishedAt })
        },
        select: { id: true }
      });
      if (!alreadyPublished) {
        await tx.packageGradeHistoryEvent.create({
          data: { packageGradeId: saved.id, eventType: "PUBLISHED" }
        });
        if (!prev?.finalCutState) newlyPublishedUserIds.push(member.userId);
      }
    }
  });

  if (newlyPublishedUserIds.length > 0) {
    const sample = existing.find((grade) => newlyPublishedUserIds.includes(grade.userId));
    const finalCutMax = (await getClassPolicy()).grading.packages.finalCutPoints;
    const official = sample?.finalCutPoints ?? sample?.awardedFinalCutPoints ?? sample?.effortPoints ?? 0;
    notifyMembersGradesPublished({
      members: row.members
        .filter((member) => newlyPublishedUserIds.includes(member.userId))
        .map((member) => member.user),
      cycleNumber: row.cycleNumber,
      totalPoints: gradeTotal(official),
      percentage: gradePercentage(gradeTotal(official), finalCutMax),
      maxPoints: finalCutMax
    });
  }

  return {
    feedback: nextFeedback,
    published: true,
    publishedAt: publishedAt.toISOString()
  };
}

export { applyLatePenalty };
