import type { Prisma } from "@prisma/client";
import { gradingProgress } from "@/src/lib/meetings/grading-queue";
import type { MeetingGradingItem, MeetingGradingPackage, MeetingGradingQueue } from "@/src/lib/meetings/types";
import { isEligibleForSecondRevision } from "@/src/lib/package-revisions";
import { prisma } from "@/src/lib/prisma";
import { userDisplayName } from "@/src/lib/user-display";
import type { MeetingViewer } from "@/src/server/meetings-access";
import { isMeetingExec } from "@/src/server/meetings-rules";
import { getClassPolicy } from "@/src/server/class-policy";
import { loadFinalCutGradePanel } from "@/src/server/package-cycle-stage";
import { loadRequiredFinalCutGraders } from "@/src/server/package-progress-data";

/**
 * Grading session in an execs-only meeting: every Final Cut (any cycle) that a required grader
 * hasn't finished scoring, and the grade panel of the one being watched. Execs only; saving
 * scores, feedback and publishing go through the Final Cut window's own routes and rules.
 */

const newestPlayable = {
  where: { status: "READY", sourceType: "VIDEO" },
  orderBy: { versionNumber: "desc" },
  take: 1,
  select: { id: true, versionNumber: true, durationSeconds: true }
} satisfies Prisma.MediaItem$versionsArgs;

const memberSelect = {
  orderBy: { createdAt: "asc" },
  select: { userId: true, user: { select: { name: true, nickname: true, email: true } } }
} satisfies Prisma.PackageProgressRow$membersArgs;

function topicOf(topic: string) {
  return topic.trim() || "Untitled package";
}

function memberNames(members: Array<{ user: { name: string | null; nickname: string | null; email: string | null } }>) {
  return members.map((member) => userDisplayName(member.user)).filter(Boolean);
}

export function requireGradingExec(viewer: MeetingViewer) {
  if (!isMeetingExec(viewer.role)) throw new Error("FORBIDDEN");
}

export async function listGradingQueue(viewer: MeetingViewer): Promise<MeetingGradingQueue> {
  requireGradingExec(viewer);
  const [graders, rows] = await Promise.all([
    loadRequiredFinalCutGraders(),
    prisma.packageProgressRow.findMany({
      where: { cycleNumber: { gt: 0 }, finalCutMediaItemId: { not: null } },
      orderBy: [{ cycleNumber: "asc" }, { rowOrder: "asc" }],
      select: {
        id: true,
        cycleNumber: true,
        rowOrder: true,
        groupTopic: true,
        members: memberSelect,
        finalCutMediaItem: { select: { id: true, deletedAt: true, versions: newestPlayable } }
      }
    })
  ]);
  const playable = rows.filter((row) => row.finalCutMediaItem && !row.finalCutMediaItem.deletedAt && row.finalCutMediaItem.versions[0]);
  const [scores, grades, policy] = await Promise.all([
    prisma.packageFinalCutScore.findMany({
      where: { rowId: { in: playable.map((row) => row.id) } },
      select: { rowId: true, graderUserId: true, memberUserId: true }
    }),
    prisma.packageGrade.findMany({
      where: {
        awardedFinalCutPoints: { not: null },
        OR: playable.map((row) => ({ cycleNumber: row.cycleNumber, userId: { in: row.members.map((member) => member.userId) } }))
      },
      select: { cycleNumber: true, userId: true, awardedFinalCutPoints: true, revisionCount: true }
    }),
    getClassPolicy()
  ]);
  const graderIds = graders.map((grader) => grader.userId);
  // A member who keeps an earlier grade while the group revises for someone else can't be
  // rescored (the grade panel locks them), so they never hold a package in the queue.
  const keepsGrade = new Set(
    grades
      .filter((grade) => !isEligibleForSecondRevision(grade.awardedFinalCutPoints, grade.revisionCount, policy.grading))
      .map((grade) => `${grade.cycleNumber}:${grade.userId}`)
  );

  const items: MeetingGradingItem[] = [];
  for (const row of playable) {
    const item = row.finalCutMediaItem!;
    const version = item.versions[0]!;
    const progress = gradingProgress({
      graderIds,
      memberIds: row.members.map((member) => member.userId).filter((id) => !keepsGrade.has(`${row.cycleNumber}:${id}`)),
      scores: scores.filter((score) => score.rowId === row.id),
      viewerUserId: viewer.userId
    });
    if (!progress.pending) continue;
    items.push({
      rowId: row.id,
      cycleNumber: row.cycleNumber,
      rowOrder: row.rowOrder,
      topic: topicOf(row.groupTopic),
      members: memberNames(row.members),
      mediaId: item.id,
      versionId: version.id,
      versionNumber: version.versionNumber,
      durationSeconds: version.durationSeconds,
      gradersDone: progress.done,
      gradersTotal: progress.total,
      mineDone: progress.mineDone
    });
  }
  return { items };
}

/** The package whose Final Cut item is `mediaId` (what the call is watching), with its grade panel. */
export async function loadGradingPackage(viewer: MeetingViewer, mediaId: string): Promise<MeetingGradingPackage> {
  requireGradingExec(viewer);
  const row = await prisma.packageProgressRow.findFirst({
    where: { cycleNumber: { gt: 0 }, finalCutMediaItemId: mediaId },
    select: { id: true, cycleNumber: true, rowOrder: true, groupTopic: true, members: memberSelect }
  });
  if (!row) throw new Error("NOT_FOUND");
  const grade = await loadFinalCutGradePanel({ rowId: row.id, role: viewer.role, userId: viewer.userId });
  return {
    rowId: row.id,
    cycleNumber: row.cycleNumber,
    rowOrder: row.rowOrder,
    topic: topicOf(row.groupTopic),
    members: memberNames(row.members),
    grade
  };
}
