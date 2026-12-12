import { isAppReviewEmail } from "@/src/lib/app-review";
import {
  buildUserNameCandidates,
  extractMentionUserIds,
  groupMembersIncludeUserName
} from "@/src/lib/group-members";
import type { NavPackageStatus, PackageStageSlug } from "@/src/lib/sidebar-nav";
import type { CycleStageStatus } from "@/src/lib/package-stage-status";
import { pacificDateKey } from "@/src/lib/deadlines";
import { maxCheckInPointsPerCycle } from "@/src/lib/package-stages";
import { gradeWeights, type GradeWeights } from "@/src/lib/grading";
import { DEFAULT_GRADING_POLICY, type GradingPolicy } from "@/src/lib/policy/grading-policy";
import { getClassPolicy } from "@/src/server/class-policy";
import {
  approvedExtensionDaysFor,
  extensionRequestVisibleTo,
  type ExtensionGrant
} from "@/src/lib/package-extensions";
import type { PlatformRole } from "@prisma/client";
import { prisma } from "@/src/lib/prisma";
import { labeledUser, userDisplayName } from "@/src/lib/user-display";
import { activeCycleNumberFor, ensurePackageProgressDefaults } from "@/src/server/package-progress-data";
import { resolveStudentCycleNumber } from "@/src/server/package-cycle-stage";
import { loadStageCommentUnread } from "@/src/server/package-stage-comments";
import { loadGradebookExtras } from "@/src/server/student-gradebook";
import { buildGradeSummary } from "@/src/server/student-grade-summary";


/** True when a media title already ends with its version ("… Version 6", "… v6"). */
export function titleNamesVersion(title: string, versionNumber: number) {
  return new RegExp(`(?:\\bversion\\s*|\\bv)${versionNumber}\\s*$`, "i").test(title.trim());
}

export type DashboardStage = {
  key: "proofOfContact" | "aRollBRoll" | "initialCut" | "finalCut";
  label: string;
  done: boolean;
  status?: CycleStageStatus;
  dueDate: string | null;
};

export type DashboardUpNext = {
  cycleNumber: number;
  groupTopic: string | null;
  finalCutDate: string | null;
  producerName: string | null;
  memberNames: string[];
  checkInsDone: number;
  checkInsTotal: number;
  stages: DashboardStage[];
};

export type DashboardWeekDay = {
  weekday: string;
  points: number | null;
  maxPoints: number;
};

export type DashboardActivityEntry = {
  id: string;
  actorName: string | null;
  actorEmail: string | null;
  initials: string;
  verb: string;
  subject: string | null;
  createdAt: string;
};

export type DashboardData = {
  upNext: DashboardUpNext | null;
  activity: DashboardActivityEntry[];
};

export type StudentDashboardSnapshot = {
  letter: string | null;
  percentage: number | null;
  /** Category weights as fractions (Admin → Class rules). */
  weights: GradeWeights;
  packages: { earned: number; possible: number };
  participation: { earned: number; possible: number };
  livestreamHours: number;
  requiredLivestreamHours: number;
  livestreamPoints: number | null;
  semesterLabel: string;
  thisWeek: {
    label: string;
    earned: number;
    possible: number;
    days: DashboardWeekDay[];
  } | null;
  extension: DashboardExtensionStatus | null;
  unreadFeedback: number;
};

/**
 * The student's extension on their current cycle: approved days that cover them, and whether a
 * request is still pending ("awaiting-you" when they haven't agreed to it yet). Null when they
 * are on no package group this cycle.
 */
export type DashboardExtensionStatus = {
  approvedDays: number;
  pending: "awaiting-you" | "pending" | null;
};

type ExtensionStatusRow = {
  extension: boolean;
  extensionRequests: Array<
    ExtensionGrant & {
      status: "PENDING" | "APPROVED" | "DENIED";
      producerGranted: boolean;
      memberConsents: Array<{ userId: string; agreed: boolean }>;
    }
  >;
};

export function studentExtensionStatus(row: ExtensionStatusRow | null, userId: string): DashboardExtensionStatus | null {
  if (!row) return null;
  const approved = row.extensionRequests.filter((request) => request.status === "APPROVED");
  const pending = row.extensionRequests.filter(
    (request) => request.status === "PENDING" && extensionRequestVisibleTo(request, userId)
  );
  const awaitingYou = pending.some(
    (request) =>
      !request.producerGranted &&
      !request.memberConsents.some((consent) => consent.userId === userId && consent.agreed)
  );
  return {
    approvedDays: approvedExtensionDaysFor({ extension: row.extension, extensionRequests: approved }, userId),
    pending: awaitingYou ? "awaiting-you" : pending.length > 0 ? "pending" : null
  };
}

async function loadStudentExtensionStatus(userId: string, cycleNumber: number) {
  const row = await prisma.packageProgressRow.findFirst({
    where: { cycleNumber, members: { some: { userId } } },
    select: {
      extension: true,
      extensionRequests: {
        where: { status: { in: ["APPROVED", "PENDING"] } },
        select: {
          status: true,
          requestedDays: true,
          grantedDays: true,
          grantedUserIds: true,
          producerGranted: true,
          memberConsents: { select: { userId: true, agreed: true } }
        }
      }
    }
  });
  return studentExtensionStatus(row, userId);
}

export function snapshotPackageTotals(
  finalCutPoints: Array<number | null>,
  checkInPoints: Array<number | null>,
  checkInPossible?: Array<number | null>,
  policy: GradingPolicy = DEFAULT_GRADING_POLICY
) {
  const finals = sumGraded(finalCutPoints);
  const checks = sumGraded(checkInPoints);
  const checkPossible = checkInPoints.reduce<number>((total, earned, index) => {
    if (earned === null) {
      return total;
    }
    return total + (checkInPossible?.[index] ?? maxCheckInPointsPerCycle(policy));
  }, 0);
  return {
    earned: finals.earned + checks.earned,
    possible: finals.count * policy.packages.finalCutPoints + checkPossible
  };
}

function sumGraded(values: Array<number | null>) {
  return values.reduce(
    (acc, value) => {
      if (value === null) return acc;
      return { earned: acc.earned + value, count: acc.count + 1 };
    },
    { earned: 0, count: 0 }
  );
}

export function pickCurrentParticipationWeek<T extends { weekStart: string }>(
  weeks: T[],
  today = pacificDateKey(new Date())
): T | null {
  if (weeks.length === 0) {
    return null;
  }

  const current = weeks.findIndex((week, index) => {
    const nextStart = weeks[index + 1]?.weekStart;
    return week.weekStart <= today && (!nextStart || nextStart > today);
  });

  return weeks[current >= 0 ? current : 0] ?? null;
}

const STAGE_DEFS: Array<{
  key: DashboardStage["key"];
  label: string;
  slug: PackageStageSlug;
  dateField: "proofOfContactDate" | "aRollBRollDate" | "initialCutDate" | "finalCutDate";
}> = [
  { key: "proofOfContact", slug: "brainstorming", label: "Brainstorming & Proof of Contact", dateField: "proofOfContactDate" },
  { key: "aRollBRoll", slug: "a-roll", label: "A-roll / B-roll", dateField: "aRollBRollDate" },
  { key: "initialCut", slug: "initial-cut", label: "Initial Cut", dateField: "initialCutDate" },
  { key: "finalCut", slug: "final-cut", label: "Final Cut", dateField: "finalCutDate" }
];

function buildInitials(name: string | null, email: string | null): string {
  const source = (name?.trim() || email?.split("@")[0] || "").trim();
  if (!source) return "??";
  return source
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "??";
}

function activityVerb(type: string): string {
  switch (type) {
    case "media.upload.initialized":
      return "uploaded";
    case "media.upload.ready":
      return "published";
    case "media.version.upload.initialized":
      return "uploaded a new version of";
    case "media.version.upload.ready":
      return "published a new version of";
    case "comment.created":
    case "comment.created.guest":
      return "commented on";
    case "comment.reply":
    case "comment.reply.guest":
      return "replied on";
    case "comment.resolved":
      return "resolved a comment on";
    case "approval.changed":
      return "updated approval on";
    default:
      return "updated";
  }
}

const dashboardPersonSelect = { id: true, name: true, nickname: true, email: true } as const;

const upNextRowSelect = {
  groupMembers: true,
  groupTopic: true,
  pitching: true,
  proofOfContact: true,
  aRollBRoll: true,
  initialCut: true,
  finalCut: true,
  assignedProducer: { select: dashboardPersonSelect },
  assignedExecutiveProducer: { select: dashboardPersonSelect },
  members: { select: { user: { select: dashboardPersonSelect } } }
} as const;

/**
 * Up next needs only the viewer's own row of the active cycle. Same pick as before (the first
 * row, in rowOrder, whose member list mentions the viewer, else the first that names them), but
 * only rows that mention them load with people; the name fallback reads just member text and
 * loads its one row after. Active cycle (activeCycleNumberFor) and row order match
 * loadPackageProgressData.
 */
async function loadUpNextCycle(userId: string, candidates: Set<string>, cycle?: number | null) {
  const activeCycleNumber = cycle ?? activeCycleNumberFor(await ensurePackageProgressDefaults());
  const [mentionRows, nameRows, cycleMeta] = await Promise.all([
    prisma.packageProgressRow.findMany({
      where: { cycleNumber: activeCycleNumber, groupMembers: { contains: `(${userId})` } },
      orderBy: { rowOrder: "asc" },
      select: upNextRowSelect
    }),
    candidates.size > 0
      ? prisma.packageProgressRow.findMany({
          where: { cycleNumber: activeCycleNumber },
          orderBy: { rowOrder: "asc" },
          select: { id: true, groupMembers: true }
        })
      : Promise.resolve([]),
    prisma.packageCycle.findUnique({
      where: { cycleNumber: activeCycleNumber },
      select: {
        proofOfContactDate: true,
        aRollBRollDate: true,
        initialCutDate: true,
        finalCutDate: true
      }
    })
  ]);
  const mentioned = mentionRows.find((row) => extractMentionUserIds(row.groupMembers).includes(userId));
  const named = mentioned ? null : nameRows.find((row) => groupMembersIncludeUserName(row.groupMembers, candidates));
  const myRow =
    mentioned ??
    (named
      ? await prisma.packageProgressRow.findUnique({ where: { id: named.id }, select: upNextRowSelect })
      : null);
  return { activeCycleNumber, myRow, cycleMeta };
}

export async function getDashboardData({
  userId,
  userName,
  userEmail,
  packageStatus,
  workspaceIds
}: {
  userId: string;
  userName: string | null;
  userEmail: string | null;
  /** Web Home follows the cycle selected in My package. */
  packageStatus?: Promise<NavPackageStatus | null>;
  /** May be pending: up next doesn't need it, so it starts before the workspaces load. */
  workspaceIds: string[] | Promise<string[]>;
}): Promise<DashboardData> {
  // Up next and recent activity are independent; load them side by side.
  const upNextPromise = (async () => {
    let upNext: DashboardUpNext | null = null;
    // The App Review account is in no package; name matching must never find a real one.
    if (isAppReviewEmail(userEmail)) return upNext;

    try {
      const pkg = await packageStatus;
      const progress = await loadUpNextCycle(userId, buildUserNameCandidates(userName, userEmail), pkg?.cycleNumber);
      const { cycleMeta, myRow } = progress;

      if (myRow) {
        const checkIns = [
          Boolean(myRow.pitching),
          Boolean(myRow.proofOfContact),
          Boolean(myRow.aRollBRoll),
          Boolean(myRow.initialCut)
        ];

        upNext = {
          cycleNumber: progress.activeCycleNumber,
          groupTopic: myRow.groupTopic?.trim() || null,
          finalCutDate: cycleMeta?.finalCutDate?.toISOString() ?? null,
          producerName:
            (myRow.assignedProducer ? labeledUser(myRow.assignedProducer).name?.trim() : null) ||
            (myRow.assignedExecutiveProducer ? labeledUser(myRow.assignedExecutiveProducer).name?.trim() : null) ||
            null,
          memberNames: myRow.members
            .map(({ user }) => labeledUser(user))
            .map((member) => member.name?.trim() || member.email?.split("@")[0] || "")
            .filter(Boolean),
          checkInsDone: checkIns.filter(Boolean).length,
          checkInsTotal: checkIns.length,
          stages: STAGE_DEFS.map((stage) => {
            const closes = pkg?.dueDates?.[stage.slug];
            return {
              key: stage.key,
              label: stage.label,
              done: Boolean(myRow[stage.key]),
              status: pkg?.statuses?.[stage.slug],
              // The home formatter expects a calendar day at midnight UTC, not a closing instant.
              dueDate: closes ? pacificDateKey(new Date(closes)) : cycleMeta?.[stage.dateField]?.toISOString() ?? null
            };
          })
        };
      }
    } catch (err) {
      console.error("Failed to load package progress for dashboard:", err);
      upNext = null;
    }
    return upNext;
  })();

  const activityPromise = (async () => {
    let activity: DashboardActivityEntry[] = [];
    const ids = await workspaceIds;

    if (ids.length > 0) {
      try {
        const events = await prisma.activityEvent.findMany({
          where: { workspaceId: { in: ids }, actorId: userId },
          orderBy: { createdAt: "desc" },
          take: 6,
          include: {
            actor: { select: { id: true, name: true, nickname: true, email: true } },
            mediaItem: { select: { title: true } },
            mediaVersion: {
              select: { versionNumber: true, mediaItem: { select: { title: true } } }
            }
          }
        });

        activity = events.map((event) => {
          const actorName = event.actor ? userDisplayName(event.actor) || event.actor.name : null;
          const actorEmail = event.actor?.email ?? null;
          const subjectTitle =
            event.mediaVersion?.mediaItem?.title ?? event.mediaItem?.title ?? null;
          const versionNumber = event.mediaVersion?.versionNumber;
          // Titles like "Initial Cut Version 6" already name the version.
          const subjectVersion =
            versionNumber && !(subjectTitle && titleNamesVersion(subjectTitle, versionNumber)) ? ` v${versionNumber}` : "";
          return {
            id: event.id,
            actorName,
            actorEmail,
            initials: buildInitials(actorName, actorEmail),
            verb: activityVerb(event.type),
            subject: subjectTitle ? `${subjectTitle}${subjectVersion}` : null,
            createdAt: event.createdAt.toISOString()
          };
        });
      } catch (err) {
        console.error("Failed to load activity events for dashboard:", err);
        activity = [];
      }
    }
    return activity;
  })();

  const [upNext, activity] = await Promise.all([upNextPromise, activityPromise]);
  return { upNext, activity };
}

/**
 * known.platformRole: the caller's already-resolved role for this user (same lookup
 * buildGradeSummary would do), so it skips re-reading the User row.
 */
export async function loadStudentDashboardSnapshot(
  userId: string,
  known?: { platformRole: PlatformRole | null }
): Promise<StudentDashboardSnapshot> {
  // Extensions, unread feedback and the gradebook extras don't depend on the grade summary; load
  // them alongside it. The extras only use cycle numbers and check-ins for their `checkIns`, which
  // the snapshot never reads, so they don't wait for the summary.
  const cycleNumber = resolveStudentCycleNumber(userId);
  const [gradeSummary, extras, extension, unread, policy] = await Promise.all([
    buildGradeSummary(userId, undefined, known),
    loadGradebookExtras(userId, [], []),
    cycleNumber.then((cycle) => loadStudentExtensionStatus(userId, cycle)),
    cycleNumber.then((cycle) => loadStageCommentUnread(userId, cycle)),
    getClassPolicy()
  ]);
  const thisWeek = pickCurrentParticipationWeek(extras.weeks);

  return {
    letter: gradeSummary.letter,
    percentage: gradeSummary.percentage,
    weights: gradeWeights(policy.grading),
    packages: snapshotPackageTotals(
      gradeSummary.countedFinalCutPoints,
      gradeSummary.countedCheckInPoints,
      gradeSummary.countedCheckInPossible,
      policy.grading
    ),
    participation: {
      earned: gradeSummary.participationEarned,
      possible: gradeSummary.participationPossible
    },
    livestreamHours: extras.livestreamHours,
    requiredLivestreamHours: extras.requiredLivestreamHours,
    livestreamPoints: gradeSummary.livestreamPoints,
    semesterLabel: extras.semester.label,
    thisWeek: thisWeek
      ? {
          label: thisWeek.label,
          earned: thisWeek.earned,
          possible: thisWeek.fullPossible,
          days: thisWeek.days
            .filter((day) => day.maxPoints > 0)
            .map((day) => ({
              weekday: day.weekday,
              points: day.points,
              maxPoints: day.maxPoints
            }))
        }
      : null,
    extension,
    unreadFeedback: Object.values(unread).reduce((sum, count) => sum + count, 0)
  };
}

export function formatRelativeTime(dateIso: string, now: Date = new Date()): string {
  const then = new Date(dateIso);
  const diffMs = now.getTime() - then.getTime();
  if (Number.isNaN(diffMs)) return "—";
  const diffSec = Math.max(0, Math.round(diffMs / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffH = Math.round(diffMin / 60);
  if (diffH < 24) return `${diffH} h ago`;
  const diffD = Math.round(diffH / 24);
  if (diffD < 30) return `${diffD} d ago`;
  return then.toLocaleDateString();
}

export function formatStageDueLabel(dueDate: string | null, now: Date = new Date()): string | null {
  if (!dueDate) return null;
  const due = new Date(dueDate);
  if (Number.isNaN(due.getTime())) return null;
  const todayUtc = Date.parse(`${pacificDateKey(now)}T00:00:00.000Z`);
  const dueUtc = Date.UTC(due.getUTCFullYear(), due.getUTCMonth(), due.getUTCDate());
  const diffDays = Math.round((dueUtc - todayUtc) / 86_400_000);
  const dateLabel = due.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC"
  });
  if (diffDays === 0) return `Due ${dateLabel} · today`;
  if (diffDays > 0) return `Due ${dateLabel} · in ${diffDays} day${diffDays === 1 ? "" : "s"}`;
  return `Due ${dateLabel} · ${Math.abs(diffDays)} day${Math.abs(diffDays) === 1 ? "" : "s"} ago`;
}
