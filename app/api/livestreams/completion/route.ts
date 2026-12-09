import { handleRouteError } from "@/src/lib/api-errors";
import { requireUserId, syncUserProfile } from "@/src/lib/auth";
import { ok } from "@/src/lib/http";
import {
  livestreamCreditFraction,
  livestreamAttendeeHours,
  livestreamMaxPoints,
  livestreamPointsFromHours,
  livestreamPointsFromManagedCount,
  livestreamRequiredHours,
  REQUIRED_MANAGED_LIVESTREAMS,
  semesterForDate
} from "@/src/lib/livestream";
import { isExcludedFromGrading, loadNonGradableEmails } from "@/src/lib/gradable-roster";
import { getPlatformAccess } from "@/src/lib/platform-admin";
import { prisma } from "@/src/lib/prisma";
import { getClassPolicy } from "@/src/server/class-policy";
import { requireLivestreamManagerAccess } from "@/src/server/livestream-access";
import { managedLivestreamCountsByUserIds } from "@/src/server/livestream-credit";
import { userDisplayName } from "@/src/lib/user-display";

/**
 * Completion roster for the current (or query) semester.
 * Producers + livestream managers only. Execs (EP, adviser, super admin) are left out;
 * associate producers still need livestream credit and stay listed.
 */
export async function GET() {
  try {
    const userId = await requireUserId();
    const user = await syncUserProfile(userId);
    const access = await getPlatformAccess(user.email);
    await requireLivestreamManagerAccess(user.id, access.role);

    const policy = await getClassPolicy();
    const semester = semesterForDate(new Date(), policy);
    const requiredHours = livestreamRequiredHours(policy);
    const maxPoints = livestreamMaxPoints(policy);
    const now = new Date();

    const [users, staffEmails, completedEvents, upcomingEvents] = await Promise.all([
      prisma.user.findMany({
        select: { id: true, name: true, nickname: true, email: true },
        orderBy: [{ name: "asc" }, { email: "asc" }]
      }),
      loadNonGradableEmails(),
      prisma.livestreamEvent.findMany({
        where: {
          status: "COMPLETED",
          startsAt: { gte: semester.start, lte: semester.end }
        },
        select: {
          id: true,
          title: true,
          startsAt: true,
          hours: true,
          attendees: { select: { userId: true, creditHours: true } }
        }
      }),
      // Livestreams people are signed up for that haven't happened yet (the shaded part of the bar).
      prisma.livestreamEvent.findMany({
        where: {
          status: "SCHEDULED",
          startsAt: { gte: now, lte: semester.end }
        },
        select: {
          hours: true,
          attendees: { select: { userId: true, creditHours: true } }
        }
      })
    ]);

    const students = users.filter((user) => !isExcludedFromGrading(user, staffEmails));
    const managedByUser = await managedLivestreamCountsByUserIds(
      students.map((student) => student.id),
      semester
    );

    const hoursByUser = new Map<string, number>();
    const eventCountByUser = new Map<string, number>();

    for (const event of completedEvents) {
      for (const attendee of event.attendees) {
        const hours = livestreamAttendeeHours(event.hours, attendee.creditHours);
        hoursByUser.set(attendee.userId, (hoursByUser.get(attendee.userId) ?? 0) + hours);
        eventCountByUser.set(attendee.userId, (eventCountByUser.get(attendee.userId) ?? 0) + 1);
      }
    }

    const scheduledHoursByUser = new Map<string, number>();
    const scheduledCountByUser = new Map<string, number>();
    for (const event of upcomingEvents) {
      for (const attendee of event.attendees) {
        const hours = livestreamAttendeeHours(event.hours, attendee.creditHours);
        scheduledHoursByUser.set(attendee.userId, (scheduledHoursByUser.get(attendee.userId) ?? 0) + hours);
        scheduledCountByUser.set(attendee.userId, (scheduledCountByUser.get(attendee.userId) ?? 0) + 1);
      }
    }

    return ok({
      semester: {
        label: semester.label,
        start: semester.start.toISOString(),
        end: semester.end.toISOString()
      },
      requiredHours,
      requiredManagedEvents: REQUIRED_MANAGED_LIVESTREAMS,
      maxPoints,
      completedEventCount: completedEvents.length,
      rows: students.map((student) => {
        const hours = hoursByUser.get(student.id) ?? 0;
        const managedEvents = managedByUser.get(student.id);
        const isManager = managedEvents !== undefined;
        const points = isManager
          ? livestreamPointsFromManagedCount(managedEvents, policy)
          : livestreamPointsFromHours(hours, policy);
        const fraction = isManager
          ? Math.min(REQUIRED_MANAGED_LIVESTREAMS, managedEvents) / REQUIRED_MANAGED_LIVESTREAMS
          : livestreamCreditFraction(hours, policy);
        const scheduledHours = isManager ? 0 : (scheduledHoursByUser.get(student.id) ?? 0);
        return {
          userId: student.id,
          name: userDisplayName(student) || student.name,
          email: student.email,
          completedHours: Number(hours.toFixed(2)),
          completedEvents: eventCountByUser.get(student.id) ?? 0,
          requiredHours,
          isManager,
          managedEvents: managedEvents ?? 0,
          requiredManagedEvents: REQUIRED_MANAGED_LIVESTREAMS,
          creditPercent: Math.round(fraction * 100),
          scheduledHours: Number(scheduledHours.toFixed(2)),
          scheduledEvents: isManager ? 0 : (scheduledCountByUser.get(student.id) ?? 0),
          // Credit if every livestream they're signed up for goes ahead (managers: unchanged).
          projectedPercent: isManager
            ? Math.round(fraction * 100)
            : Math.round(livestreamCreditFraction(hours + scheduledHours, policy) * 100),
          points
        };
      })
    });
  } catch (error) {
    return handleRouteError(error);
  }
}
