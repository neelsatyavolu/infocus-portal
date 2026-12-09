import { Prisma, type PlatformRole } from "@prisma/client";
import { finalCutDeadlinePassed } from "@/src/lib/deadlines";
import {
  FULL_RESET_CATEGORIES,
  type FullResetCategory,
  type FullResetCounts,
  type FullResetPreview,
  withImpliedCategories
} from "@/src/lib/full-reset";
import { hardcodedPlatformRole, normalizeEmail } from "@/src/lib/platform-admin";
import { prisma } from "@/src/lib/prisma";
import { CUSTOM_QUEUE_CYCLE_NUMBER } from "@/src/lib/publishing-queue";
import { todayDateKey } from "@/src/lib/show-assignment";

export class FullResetError extends Error {
  status: number;

  constructor(message: string, status = 409) {
    super(message);
    this.status = status;
  }
}

const STAFF_ROLES: PlatformRole[] = ["SUPER_ADMIN", "EXECUTIVE_PRODUCER", "ADVISER"];

/** A round that isn't closed (draft or published) stays, with its applicants. */
const OPEN_ROUND = { status: { not: "CLOSED" } } satisfies Prisma.ApplicationRoundWhereInput;

/** On the Publishing Queue and not aired: no show date yet, or a show date from today on. */
function unairedQueueWhere(today: string): Prisma.PackageProgressRowWhereInput {
  return {
    queuedForAirAt: { not: null },
    OR: [{ queuedForShowDate: null }, { queuedForShowDate: { gte: today } }]
  };
}

/** Who and what stays, worked out before anything is deleted. */
async function loadKeepSet(actorUserId: string, now: Date) {
  const [staffAssignments, users, applicants, queueRows, openRounds] = await Promise.all([
    prisma.platformRoleAssignment.findMany({ where: { role: { in: STAFF_ROLES } }, select: { email: true } }),
    prisma.user.findMany({ select: { id: true, email: true } }),
    prisma.application.findMany({ where: { userId: { not: null }, round: OPEN_ROUND }, select: { userId: true } }),
    prisma.packageProgressRow.findMany({
      where: unairedQueueWhere(todayDateKey(now)),
      select: { id: true, finalCutMediaItemId: true, extraWriters: true, members: { select: { userId: true, user: { select: { name: true } } } } }
    }),
    prisma.applicationRound.findMany({ where: OPEN_ROUND, select: { roughCutMediaItemId: true } })
  ]);

  const staffEmails = new Set(staffAssignments.map((row) => normalizeEmail(row.email)));
  const isStaff = (user: { id: string; email: string | null }) =>
    user.id === actorUserId || Boolean(hardcodedPlatformRole(user.email)) || staffEmails.has(normalizeEmail(user.email));
  const staff = users.filter(isStaff);
  const staffIds = new Set(staff.map((user) => user.id));
  const applicantIds = [
    ...new Set(applicants.map((row) => row.userId).filter((id): id is string => Boolean(id) && !staffIds.has(id!)))
  ];
  const keptUserIds = [...staffIds, ...applicantIds];
  const keptUserIdSet = new Set(keptUserIds);
  const keptEmails = [
    ...new Set([
      ...staffEmails,
      ...users.filter((user) => keptUserIdSet.has(user.id)).map((user) => normalizeEmail(user.email))
    ])
  ].filter(Boolean);

  return {
    staffCount: staff.length,
    applicantCount: applicantIds.length,
    keptUserIds,
    keptUserIdSet,
    keptEmails,
    queueRows,
    keptRowIds: queueRows.map((row) => row.id),
    keptMediaIds: [
      ...queueRows.map((row) => row.finalCutMediaItemId),
      ...openRounds.map((round) => round.roughCutMediaItemId)
    ].filter((id): id is string => Boolean(id))
  };
}

type KeepSet = Awaited<ReturnType<typeof loadKeepSet>>;

/** Reset all is for the end of the year: it waits until no cycle's Final Cut is still ahead. */
async function blockedReason(now: Date) {
  const cycles = await prisma.packageCycle.findMany({
    where: { finalCutDate: { not: null } },
    select: { cycleNumber: true, finalCutDate: true },
    orderBy: { cycleNumber: "asc" }
  });
  const open = cycles.find((cycle) => !finalCutDeadlinePassed(cycle.finalCutDate, now));
  return open
    ? `Cycle ${open.cycleNumber}'s Final Cut isn't due yet. Reset all once every cycle has ended.`
    : null;
}

function mediaWhere(keep: KeepSet): Prisma.MediaItemWhereInput {
  return { deletedAt: null, id: { notIn: keep.keptMediaIds } };
}

function keptEmailFilter(keep: KeepSet) {
  return { NOT: { email: { in: keep.keptEmails, mode: "insensitive" as const } } };
}

/** What Reset all would remove, for the confirm dialog. Counts every category; the dialog picks. */
export async function previewFullReset(actorUserId: string, now = new Date()): Promise<FullResetPreview> {
  const keep = await loadKeepSet(actorUserId, now);
  const notKeptRow = { id: { notIn: keep.keptRowIds } };
  const counts = await Promise.all([
    prisma.user.count({ where: { id: { notIn: keep.keptUserIds } } }),
    prisma.packageProgressRow.count({ where: notKeptRow }),
    prisma.mediaItem.count({ where: mediaWhere(keep) }),
    prisma.packageGrade.count(),
    prisma.portfolioGrade.count(),
    prisma.participationEntry.count(),
    prisma.memberProducerNote.count(),
    prisma.showRolesShow.count(),
    prisma.announcement.count(),
    prisma.meeting.count(),
    prisma.hubChat.count({ where: { OR: [{ packageRowId: null }, { packageRowId: { notIn: keep.keptRowIds } }] } }),
    prisma.activityEvent.count(),
    prisma.auditLog.count(),
    prisma.applicationRound.count({ where: { status: "CLOSED" } }),
    prisma.equipmentCheckout.count({ where: { status: "RETURNED" } }),
    prisma.equipmentRequest.count({ where: { status: { not: "PENDING" } } }),
    prisma.equipmentReservation.count({ where: { status: { not: "PENDING" } } }),
    blockedReason(now)
  ]);
  const [members, packages, videos, grades, portfolios, participation, notes, shows, announcements, meetings, chats, activity, audit, rounds, checkouts, requests, reservations, blocked] =
    counts;

  return {
    counts: {
      members,
      packages,
      grades: grades + portfolios + participation + notes,
      shows,
      announcements,
      meetings: meetings + chats,
      activity: activity + audit,
      applications: rounds,
      equipmentHistory: checkouts + requests + reservations
    },
    videos,
    queueKept: keep.keptRowIds.length,
    staffKept: keep.staffCount,
    applicantsKept: keep.applicantCount,
    blockedReason: blocked
  };
}

type Step = { category: FullResetCategory; op: Prisma.PrismaPromise<unknown>; counts?: boolean };

/** Unaired queue packages move to the queue's own list with their Final Cut; their stage work goes. */
function keptQueueSteps(keep: KeepSet): Step[] {
  const keptRows = { rowId: { in: keep.keptRowIds } };
  const byId = { in: keep.keptRowIds };
  return [
    prisma.packageStageMedia.deleteMany({ where: keptRows }),
    prisma.packageStageComment.deleteMany({ where: keptRows }),
    prisma.packageStageCommentRead.deleteMany({ where: keptRows }),
    prisma.packageProofOfContact.deleteMany({ where: keptRows }),
    prisma.packageFinalCutScore.deleteMany({ where: keptRows }),
    prisma.packageOfCycleVote.deleteMany({ where: keptRows }),
    prisma.packageReviewNotice.deleteMany({ where: { progressRowId: byId } }),
    prisma.packageApproval.deleteMany({ where: { progressRowId: byId } }),
    prisma.hubChat.deleteMany({ where: { packageRowId: byId } }),
    prisma.packageProgressRow.updateMany({
      where: { id: byId },
      data: { cycleNumber: CUSTOM_QUEUE_CYCLE_NUMBER, initialCutMediaItemId: null, stageNotes: Prisma.DbNull }
    })
  ].map((op) => ({ category: "packages" as const, op }));
}

function packageSteps(keep: KeepSet, actorUserId: string): Step[] {
  return [
    // Before the rows go, so nothing still links a video that is about to be marked deleted.
    {
      category: "packages",
      op: prisma.mediaItem.updateMany({ where: mediaWhere(keep), data: { deletedAt: new Date(), deletedById: actorUserId } })
    },
    ...keptQueueSteps(keep),
    // Cascades to rosters and the rest of each package's stage work.
    { category: "packages", op: prisma.packageProgressRow.deleteMany({ where: { id: { notIn: keep.keptRowIds } } }), counts: true },
    {
      category: "packages",
      op: prisma.packageCycle.updateMany({
        data: {
          focus: "",
          pitchingDate: null,
          proofOfContactDate: null,
          aRollBRollDate: null,
          initialCutDate: null,
          finalCutDate: null,
          packageOfCycleReleasedAt: null
        }
      })
    },
    { category: "packages", op: prisma.programSetting.updateMany({ data: { classBoardCycleNumber: null } }) }
  ];
}

function gradeSteps(): Step[] {
  return [
    prisma.packageGrade.deleteMany({}),
    prisma.portfolioGrade.deleteMany({}),
    prisma.participationEntry.deleteMany({}),
    prisma.memberProducerNote.deleteMany({})
  ]
    .map((op): Step => ({ category: "grades", op, counts: true }))
    .concat(
      [
        prisma.participationGradeRequest.deleteMany({}),
        prisma.packageExtensionRequest.deleteMany({}),
        prisma.packageTotalNote.deleteMany({}),
        prisma.associateGradedCycles.deleteMany({})
      ].map((op) => ({ category: "grades", op }))
    );
}

function showSteps(): Step[] {
  return [
    { category: "shows", op: prisma.showRolesShow.deleteMany({}), counts: true },
    ...[
      prisma.showRolesConfirmation.deleteMany({}),
      prisma.anchorSlotRequest.deleteMany({}),
      prisma.showRolesNonAnchor.deleteMany({}),
      prisma.anchorVolunteer.deleteMany({}),
      prisma.anchorUnavailableNotice.deleteMany({}),
      prisma.showToss.deleteMany({}),
      prisma.paScript.deleteMany({}),
      prisma.teleprompterDoc.deleteMany({}),
      prisma.masterCalendarEntry.deleteMany({}),
      prisma.showPublication.deleteMany({}),
      prisma.showEditJob.deleteMany({}),
      prisma.livestreamEvent.deleteMany({})
    ].map((op): Step => ({ category: "shows", op }))
  ];
}

function announcementSteps(): Step[] {
  return [
    { category: "announcements", op: prisma.announcement.deleteMany({}), counts: true },
    { category: "announcements", op: prisma.announcementSubmission.deleteMany({}) },
    { category: "announcements", op: prisma.submittedAnnouncementDeletion.deleteMany({}) }
  ];
}

function meetingSteps(keep: KeepSet): Step[] {
  return [
    { category: "meetings", op: prisma.meeting.deleteMany({}), counts: true },
    // A kept queue package's chat goes with its stage work under Packages; any other chat goes here.
    {
      category: "meetings",
      op: prisma.hubChat.deleteMany({ where: { OR: [{ packageRowId: null }, { packageRowId: { notIn: keep.keptRowIds } }] } }),
      counts: true
    },
    { category: "meetings", op: prisma.meetingInviteEmail.deleteMany({ where: keptEmailFilter(keep) }) }
  ];
}

function activitySteps(): Step[] {
  return [
    { category: "activity", op: prisma.activityEvent.deleteMany({}), counts: true },
    { category: "activity", op: prisma.auditLog.deleteMany({}), counts: true },
    ...[
      prisma.thanksgivingCatch.deleteMany({}),
      prisma.thanksgivingScore.deleteMany({}),
      prisma.thanksgivingContest.deleteMany({}),
      prisma.seasonalCatch.deleteMany({}),
      prisma.seasonalScore.deleteMany({}),
      prisma.seasonalContest.deleteMany({})
    ].map((op): Step => ({ category: "activity", op }))
  ];
}

function equipmentSteps(): Step[] {
  return [
    prisma.equipmentCheckout.deleteMany({ where: { status: "RETURNED" } }),
    prisma.equipmentRequest.deleteMany({ where: { status: { not: "PENDING" } } }),
    prisma.equipmentReservation.deleteMany({ where: { status: { not: "PENDING" } } })
  ].map((op): Step => ({ category: "equipmentHistory", op, counts: true }));
}

/** Names of the members about to go, added to each kept queue package's bylines first. */
function bylineSteps(keep: KeepSet): Step[] {
  return keep.queueRows.flatMap((row): Step[] => {
    const leaving = row.members
      .filter((member) => !keep.keptUserIdSet.has(member.userId))
      .map((member) => member.user.name?.trim() ?? "")
      .filter(Boolean);
    const extraWriters = [...new Set([...leaving, ...row.extraWriters])];
    if (!leaving.length) return [];
    return [{ category: "members", op: prisma.packageProgressRow.update({ where: { id: row.id }, data: { extraWriters } }) }];
  });
}

function memberSteps(keep: KeepSet): Step[] {
  return [
    ...bylineSteps(keep),
    // Cascades to everything a member owns: rosters, grades, notes, chats, devices, sign-ins.
    { category: "members", op: prisma.user.deleteMany({ where: { id: { notIn: keep.keptUserIds } } }), counts: true },
    { category: "members", op: prisma.platformRoleAssignment.deleteMany({ where: { role: "ASSOCIATE_PRODUCER" } }) },
    { category: "members", op: prisma.allowedSignupEmail.deleteMany({ where: keptEmailFilter(keep) }) },
    { category: "members", op: prisma.platformAccessRequest.deleteMany({}) }
  ];
}

/** The steps for the picked categories, in the order they must run. */
function buildSteps(picked: Set<FullResetCategory>, keep: KeepSet, actorUserId: string): Step[] {
  const groups: Array<[FullResetCategory, () => Step[]]> = [
    ["packages", () => packageSteps(keep, actorUserId)],
    ["grades", gradeSteps],
    ["shows", showSteps],
    ["announcements", announcementSteps],
    ["meetings", () => meetingSteps(keep)],
    ["activity", activitySteps],
    ["applications", () => [{ category: "applications", op: prisma.applicationRound.deleteMany({ where: { status: "CLOSED" } }), counts: true }]],
    ["equipmentHistory", equipmentSteps],
    // Last: bylines are copied before accounts go, and other categories counted their own rows first.
    ["members", () => memberSteps(keep)]
  ];
  return groups.filter(([category]) => picked.has(category)).flatMap(([, steps]) => steps());
}

/**
 * The end-of-year wipe, in one transaction. Only the picked categories (plus what they imply) are
 * cleared; see FULL_RESET_CATEGORY_INFO for what each holds and FULL_RESET_KEPT for what always stays.
 */
export async function resetAll(input: {
  categories: readonly FullResetCategory[];
  actorUserId: string;
  now?: Date;
}): Promise<FullResetCounts> {
  const now = input.now ?? new Date();
  const blocked = await blockedReason(now);
  if (blocked) {
    throw new FullResetError(blocked);
  }
  const picked = new Set(withImpliedCategories(input.categories));
  if (!picked.size) {
    throw new FullResetError("Pick at least one thing to reset.", 400);
  }
  const keep = await loadKeepSet(input.actorUserId, now);
  const steps = buildSteps(picked, keep, input.actorUserId);
  const results = await prisma.$transaction(steps.map((step) => step.op));

  const counts = Object.fromEntries(FULL_RESET_CATEGORIES.map((category) => [category, 0])) as FullResetCounts;
  steps.forEach((step, index) => {
    if (!step.counts) return;
    const result = results[index] as { count?: number } | undefined;
    counts[step.category] += result?.count ?? 0;
  });
  return counts;
}
