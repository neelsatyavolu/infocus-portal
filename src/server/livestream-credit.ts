import {
  isDateInSemester,
  livestreamAttendeeHours,
  livestreamGradesReleased,
  livestreamMaxPoints,
  livestreamPointsFromHours,
  livestreamPointsFromManagedCount,
  semesterForDate,
  type AcademicSemester
} from "@/src/lib/livestream";
import { prisma } from "@/src/lib/prisma";
import { getClassPolicy } from "@/src/server/class-policy";
import { loadLivestreamOverrides } from "@/src/server/livestream-grade-override";

/** The semester `at` falls in, by the configured school years. */
async function currentSemester(at: Date = new Date()) {
  return semesterForDate(at, await getClassPolicy());
}

/**
 * Sum COMPLETED-event hours for a user within a semester (attendee rows only).
 */
export async function completedLivestreamHoursForUser(
  userId: string,
  semester?: AcademicSemester
) {
  const range = semester ?? (await currentSemester());
  const attendances = await prisma.livestreamAttendee.findMany({
    where: {
      userId,
      event: {
        status: "COMPLETED",
        startsAt: { gte: range.start, lte: range.end }
      }
    },
    select: {
      creditHours: true,
      event: { select: { hours: true, startsAt: true } }
    }
  });

  return attendances.reduce((total, row) => {
    if (!isDateInSemester(row.event.startsAt, range)) {
      return total;
    }
    return total + livestreamAttendeeHours(row.event.hours, row.creditHours);
  }, 0);
}

/**
 * Livestream points for the weighted grade. A score typed in the Grade Editor for the semester
 * replaces all of this (see livestream-grade-override.ts). Otherwise, a student who has met the requirement (8 hours, or
 * 4 managed livestreams for appointed managers) is graded right away; everyone else stays null
 * until two weeks before the semester ends, then gets whatever they have. Null while the semester
 * has no COMPLETED livestream (so an empty tracker is not a silent 0%).
 */
export async function resolveLivestreamPointsForUser(
  userId: string,
  at: Date = new Date()
): Promise<number | null> {
  return (await resolveLivestreamPointsByUserIds([userId], at)).get(userId) ?? null;
}

/** Same rules as resolveLivestreamPointsForUser, batched for a roster. */
export async function resolveLivestreamPointsByUserIds(
  userIds: string[],
  at: Date = new Date()
): Promise<Map<string, number | null>> {
  const result = new Map<string, number | null>();
  for (const userId of userIds) {
    result.set(userId, null);
  }
  if (userIds.length === 0) {
    return result;
  }

  const policy = await getClassPolicy();
  const semester = semesterForDate(at, policy);
  const [completedCount, overrides] = await Promise.all([
    prisma.livestreamEvent.count({
      where: {
        status: "COMPLETED",
        startsAt: { gte: semester.start, lte: semester.end }
      }
    }),
    loadLivestreamOverrides(userIds, semester.label)
  ]);
  // A score typed in the Grade Editor wins.
  const withOverrides = () => {
    for (const [userId, points] of overrides) result.set(userId, points);
    return result;
  };
  if (completedCount === 0) {
    return withOverrides();
  }

  const released = livestreamGradesReleased(at, semester);
  const [hoursByUser, managedByUser] = await Promise.all([
    completedLivestreamHoursByUserIds(userIds, semester),
    managedLivestreamCountsByUserIds(userIds, semester)
  ]);
  for (const userId of userIds) {
    const managedCount = managedByUser.get(userId);
    const points =
      managedCount !== undefined
        ? livestreamPointsFromManagedCount(managedCount, policy)
        : livestreamPointsFromHours(hoursByUser.get(userId) ?? 0, policy);
    if (released || points >= livestreamMaxPoints(policy)) {
      result.set(userId, points);
    }
  }
  return withOverrides();
}

/**
 * Managed COMPLETED livestreams per appointed livestream manager. Only managers get an
 * entry; zero-hour (cancelled-credit) events do not count.
 */
export async function managedLivestreamCountsByUserIds(
  userIds: string[],
  semester?: AcademicSemester
): Promise<Map<string, number>> {
  if (userIds.length === 0) return new Map();
  const range = semester ?? (await currentSemester());
  const [managers, events] = await Promise.all([
    prisma.livestreamManager.findMany({
      where: { userId: { in: userIds } },
      select: { userId: true }
    }),
    prisma.livestreamEvent.findMany({
      where: {
        managerUserId: { in: userIds },
        status: "COMPLETED",
        startsAt: { gte: range.start, lte: range.end }
      },
      select: { managerUserId: true, hours: true, startsAt: true }
    })
  ]);

  const counts = new Map(managers.map((row) => [row.userId, 0]));
  for (const event of events) {
    if (!event.managerUserId || !counts.has(event.managerUserId)) continue;
    if (!event.hours || !isDateInSemester(event.startsAt, range)) continue;
    counts.set(event.managerUserId, (counts.get(event.managerUserId) ?? 0) + 1);
  }
  return counts;
}

/** Completed hours remain visible even while grades are unreleased. */
export async function completedLivestreamHoursByUserIds(
  userIds: string[],
  semester?: AcademicSemester
): Promise<Map<string, number>> {
  if (userIds.length === 0) return new Map();
  const range = semester ?? (await currentSemester());
  const attendances = await prisma.livestreamAttendee.findMany({
    where: {
      userId: { in: userIds },
      event: {
        status: "COMPLETED",
        startsAt: { gte: range.start, lte: range.end }
      }
    },
    select: {
      userId: true,
      creditHours: true,
      event: { select: { hours: true, startsAt: true } }
    }
  });

  const hoursByUser = new Map<string, number>();
  for (const row of attendances) {
    if (!isDateInSemester(row.event.startsAt, range)) continue;
    hoursByUser.set(row.userId, (hoursByUser.get(row.userId) ?? 0) + livestreamAttendeeHours(row.event.hours, row.creditHours));
  }

  return hoursByUser;
}
