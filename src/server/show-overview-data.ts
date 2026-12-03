import { prisma } from "@/src/lib/prisma";
import { isCustomQueuePackage } from "@/src/lib/publishing-queue";
import { extractCalendarAnchors, extractCalendarPaAnnouncers } from "@/src/lib/calendar-show-content";
import {
  formatShowDateLabel,
  nextUpcomingShowDate,
  todayDateKey
} from "@/src/lib/show-assignment";
import { resolveScheduleDay } from "@/src/lib/school-schedule";
import { userDisplayName } from "@/src/lib/user-display";
import { listUpcomingShows, loadScheduleOverrides } from "@/src/server/show-schedule";
import {
  collectMonthAnchorNames,
  listShowRolesPool,
  suggestAnchorsForDate,
  suggestPaForDate
} from "@/src/server/show-cast";
import { resolveShowManagers } from "@/src/server/show-manager";
import { loadShowRolesConfirmation } from "@/src/server/show-roles-confirm";
import { getProgramConfig } from "@/src/server/program-settings";
import { anchorModeForDate, weekOfMonth } from "@/src/show-roles/lib/anchors";

/**
 * GET /api/show-roles/overview after its access and date checks (The Show page loads it too, for
 * first paint). `requested` is a valid date key, or null for the next show.
 */
export async function loadShowOverview(requested: string | null) {
  const upcoming = await listUpcomingShows(8);
  const today = todayDateKey();
  const endKey = upcoming[upcoming.length - 1] ?? today;
  const overrides = await loadScheduleOverrides(today, endKey);
  const dateKey = requested
    ? requested
    : nextUpcomingShowDate(today, overrides) ?? upcoming[0] ?? today;
  const schedule = resolveScheduleDay(dateKey, overrides);
  const date = new Date(`${dateKey}T12:00:00`);

  const [entry, show, queued, suggestion, paSuggestion, monthAnchors, castPool, teleprompterDoc, showManager, rolesConfirmation, config] = await Promise.all([
    prisma.masterCalendarEntry.findUnique({ where: { date: dateKey } }),
    prisma.showRolesShow.findUnique({ where: { date: dateKey } }),
    prisma.packageProgressRow.findMany({
      where: { queuedForAirAt: { not: null } },
      include: {
        members: { include: { user: { select: { name: true, nickname: true, email: true } } } }
      },
      orderBy: [{ queuedForShowDate: "asc" }, { queuedForAirAt: "desc" }]
    }),
    suggestAnchorsForDate(dateKey),
    suggestPaForDate(dateKey),
    collectMonthAnchorNames(dateKey.slice(0, 7), dateKey),
    listShowRolesPool(),
    prisma.teleprompterDoc.findFirst({
      where: {
        showDate: new Date(`${dateKey}T12:00:00.000Z`)
      },
      select: {
        id: true
      },
      orderBy: { updatedAt: "desc" }
    }),
    resolveShowManagers([dateKey, ...upcoming]),
    loadShowRolesConfirmation(dateKey),
    getProgramConfig()
  ]);

  const calendarAnchors = entry ? extractCalendarAnchors(entry.content) : [];
  const storedAnchors = Array.isArray(show?.anchors)
    ? show.anchors.filter((name): name is string => typeof name === "string" && name.length > 0)
    : [];
  const anchors = calendarAnchors.length > 0 ? calendarAnchors : storedAnchors;
  const assignments =
    show?.assignments && typeof show.assignments === "object" && !Array.isArray(show.assignments)
      ? (show.assignments as Record<string, string>)
      : {};
  const confirmed =
    show?.confirmed && typeof show.confirmed === "object" && !Array.isArray(show.confirmed)
      ? (show.confirmed as Record<string, boolean>)
      : {};

  const packages = queued.map((row) => ({
    id: row.id,
    cycleNumber: row.cycleNumber,
    groupTopic: row.groupTopic,
    custom: isCustomQueuePackage(row),
    queuedForShowDate: row.queuedForShowDate,
    members: row.members.map((member) => userDisplayName(member.user) || member.user.email)
  }));

  return {
    date: dateKey,
    label: formatShowDateLabel(dateKey),
    kind: schedule.kind,
    mode: anchorModeForDate(date),
    weekOfMonth: weekOfMonth(date),
    members: castPool.members,
    roles: config.showRoles.roles,
    anchors,
    paAnnouncers: entry ? extractCalendarPaAnnouncers(entry.content) : [],
    assignments,
    confirmed,
    showManager: showManager.managers[dateKey] ?? { name: "", source: "rotation" as const },
    showManagerPool: showManager.pool,
    rolesConfirmation,
    monthAnchors,
    suggestedAnchors: suggestion.suggested,
    suggestedPa: paSuggestion.suggested,
    packages: packages.filter((row) => row.queuedForShowDate === dateKey),
    teleprompterDocId: teleprompterDoc?.id ?? null,
    teleprompterHref: teleprompterDoc
      ? `/teleprompter?showDate=${dateKey}&doc=${teleprompterDoc.id}`
      : `/teleprompter?showDate=${dateKey}`,
    upcomingShows: upcoming.map((showDate) => ({
      date: showDate,
      label: formatShowDateLabel(showDate),
      mode: anchorModeForDate(new Date(`${showDate}T12:00:00`)),
      packageCount: packages.filter((row) => row.queuedForShowDate === showDate).length,
      showManager: showManager.managers[showDate]?.name ?? ""
    }))
  };
}
