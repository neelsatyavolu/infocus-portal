import { normalizeToss } from "@/src/lib/package-toss";
import {
  QUEUE_UPCOMING_SHOW_COUNT,
  buildShowOccupancy,
  isCustomQueuePackage,
  resolveQueuedShowDate
} from "@/src/lib/publishing-queue";
import { planDropOnPackage } from "@/src/lib/publishing-queue-reorder";
import { prisma } from "@/src/lib/prisma";
import { isSpecialShowDay } from "@/src/lib/school-schedule";
import { listUpcomingShowDays } from "@/src/server/show-schedule";

export async function setQueuedForAir(rowId: string, queued: boolean, showDate?: string | null) {
  const row = await prisma.packageProgressRow.findUniqueOrThrow({
    where: { id: rowId },
    select: {
      queuedForAirAt: true,
      queuedForShowDate: true,
      rejectedAt: true,
      finalCutMediaItem: { select: { deletedAt: true, currentVersion: { select: { id: true, status: true } } } }
    }
  });
  if (queued && row.rejectedAt) {
    throw new Error("This package was rejected. Un-reject it before sending it to the queue.");
  }
  if (!queued) {
    return prisma.packageProgressRow.update({
      where: { id: rowId },
      data: { queuedForAirAt: null, queuedForShowDate: null, queuedMediaVersionId: null }
    });
  }
  // YouTube publishes only the version that was current when a producer queued (or re-queued) the package.
  const currentCut = row.finalCutMediaItem?.deletedAt ? null : row.finalCutMediaItem?.currentVersion;
  const queuedMediaVersionId = currentCut?.status === "READY" ? currentCut.id : null;
  // A package may hold its show before its final cut is in: the queue marks it, the show editor
  // and YouTube skip it until the upload lands (they read the final cut at run time).

  const [upcoming, occupiedRows] = await Promise.all([
    listUpcomingShowDays(QUEUE_UPCOMING_SHOW_COUNT),
    prisma.packageProgressRow.findMany({
      where: {
        queuedForAirAt: { not: null },
        queuedForShowDate: { not: null },
        id: { not: rowId }
      },
      select: { id: true, queuedForShowDate: true }
    })
  ]);

  const nextShow = resolveQueuedShowDate({
    requestedShowDate: showDate,
    currentShowDate: row.queuedForShowDate,
    // Special shows (e.g. Spirit Week recaps) only get packages placed by hand.
    upcomingShows: upcoming.filter((day) => !isSpecialShowDay(day)).map((day) => day.date),
    occupancy: buildShowOccupancy(occupiedRows)
  });

  return prisma.packageProgressRow.update({
    where: { id: rowId },
    data: {
      queuedForAirAt: row.queuedForAirAt ?? new Date(),
      queuedForShowDate: nextShow,
      queuedMediaVersionId,
      notForAirAt: null
    }
  });
}

/**
 * "Don't queue": the Final Cut stays a Final Cut but is kept off the publishing queue (and off
 * producers' to-queue list). Marking it takes the package off the queue if it was on it.
 */
export async function setNotForAir(rowId: string, notForAir: boolean) {
  const row = await prisma.packageProgressRow.findUnique({ where: { id: rowId }, select: { notForAirAt: true } });
  if (!row) throw new Error("NOT_FOUND");
  return prisma.packageProgressRow.update({
    where: { id: rowId },
    data: notForAir
      ? {
          notForAirAt: row.notForAirAt ?? new Date(),
          queuedForAirAt: null,
          queuedForShowDate: null,
          queuedMediaVersionId: null
        }
      : { notForAirAt: null }
  });
}

/**
 * A package dropped onto another one: it takes that package's place and the ones between shift a
 * slot (src/lib/publishing-queue-reorder.ts). The plan is worked out from the database, not the
 * page, and saved in one transaction. Returns how many packages moved.
 */
export async function dropQueuedPackageOnPackage(draggedId: string, targetId: string) {
  const [upcoming, rows] = await Promise.all([
    listUpcomingShowDays(QUEUE_UPCOMING_SHOW_COUNT),
    prisma.packageProgressRow.findMany({
      where: { queuedForAirAt: { not: null } },
      select: { id: true, queuedForShowDate: true, queuedForAirAt: true }
    })
  ]);
  const plan = planDropOnPackage({
    rows: rows.map((row) => ({
      id: row.id,
      queuedForShowDate: row.queuedForShowDate,
      queuedForAirAt: row.queuedForAirAt?.toISOString() ?? null
    })),
    shows: upcoming.map((day) => ({ date: day.date, special: isSpecialShowDay(day) })),
    draggedId,
    targetId
  });
  if (!plan.ok) throw new Error(plan.error);
  await prisma.$transaction(
    plan.moves.map((move) =>
      prisma.packageProgressRow.update({ where: { id: move.rowId }, data: { queuedForShowDate: move.showDate } })
    )
  );
  return plan.moves.length;
}

/** Full names of everyone registered, for the co-reporter picker (the byline needs a full name). */
export async function listWriterCandidates() {
  const users = await prisma.user.findMany({ where: { email: { not: null }, name: { not: null } }, select: { name: true }, orderBy: { name: "asc" } });
  return [...new Set(users.flatMap(({ name }) => name?.trim() ? [name.trim()] : []))];
}

/** Producers' co-reporters for a queued package's infocusnews.tv byline. Returns the saved names. */
export async function setExtraWriters(rowId: string, names: string[]) {
  const row = await prisma.packageProgressRow.findUnique({ where: { id: rowId }, select: { queuedForAirAt: true } });
  if (!row) throw new Error("NOT_FOUND");
  if (!row.queuedForAirAt) throw new Error("Put this package on the queue first.");
  const saved = await prisma.packageProgressRow.update({ where: { id: rowId }, data: { extraWriters: names }, select: { extraWriters: true } });
  return saved.extraWriters;
}

/**
 * Producers' toss for a custom (uploaded) package, which has no Final Cut tab to write one on.
 * Blank clears it. Feeds the teleprompter and the YouTube description like any toss.
 */
export async function setCustomPackageToss(rowId: string, toss: string) {
  const row = await prisma.packageProgressRow.findUnique({
    where: { id: rowId },
    select: { cycleNumber: true, groupType: true, queuedForAirAt: true }
  });
  if (!row) throw new Error("NOT_FOUND");
  if (!isCustomQueuePackage(row)) throw new Error("Write this package's toss on its Final Cut tab.");
  if (!row.queuedForAirAt) throw new Error("Put this package on the queue first.");
  const saved = await prisma.packageProgressRow.update({
    where: { id: rowId },
    data: { finalCutToss: normalizeToss(toss) },
    select: { finalCutToss: true }
  });
  return saved.finalCutToss;
}

/**
 * Renames a custom (uploaded) package: its topic and its video's title, which the YouTube
 * title uses. Roster packages take their topic from Package Cycle.
 */
export async function setCustomPackageTitle(rowId: string, title: string) {
  const row = await prisma.packageProgressRow.findUnique({
    where: { id: rowId },
    select: { cycleNumber: true, groupType: true, finalCutMediaItemId: true }
  });
  if (!row) throw new Error("NOT_FOUND");
  if (!isCustomQueuePackage(row)) throw new Error("Rename this package on Package Cycle.");
  const mediaItemId = row.finalCutMediaItemId;
  const [saved] = await prisma.$transaction([
    prisma.packageProgressRow.update({ where: { id: rowId }, data: { groupTopic: title }, select: { groupTopic: true } }),
    ...(mediaItemId ? [prisma.mediaItem.update({ where: { id: mediaItemId }, data: { title } })] : [])
  ]);
  return saved.groupTopic;
}
