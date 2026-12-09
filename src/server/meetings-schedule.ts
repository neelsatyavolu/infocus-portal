import { isClassBreakNight } from "@/src/lib/class-breaks";
import { PRODUCER_SERIES, UPCOMING_WINDOW_DAYS, producerOccurrences, producerSlotStart } from "@/src/lib/meetings/schedule";
import type { MeetingListResponse } from "@/src/lib/meetings/types";
import type { MeetingPolicy } from "@/src/lib/policy/meeting-policy";
import { prisma } from "@/src/lib/prisma";
import {
  assertCanSeeMeeting,
  meetingDetailSelect,
  meetingSummarySelect,
  toMeetingDetail,
  toMeetingSummary,
  visibleMeetingWhere,
  type MeetingViewer
} from "@/src/server/meetings-access";
import { queueMeetingCalendar } from "@/src/server/meetings-google-calendar";
import { meetingPeopleByIds } from "@/src/server/meetings-people";
import { REOPEN_WINDOW_MS } from "@/src/server/meetings-reopen";
import { isMeetingExec } from "@/src/server/meetings-rules";
import { getProgramConfig } from "@/src/server/program-settings";

const DAY_MS = 24 * 60 * 60 * 1000;
export const MAX_MEETING_DURATION_MS = 8 * 60 * 60 * 1000;
const PAST_LIMIT = 30;

/**
 * Creates missing default-series slots for the next 21 days, on the days and at the time set in
 * Admin (meeting policy). Idempotent: (seriesKey, occurrenceKey)
 * is unique, so moved slots keep their key and are never regenerated, and cancelled ones stay CANCELED.
 * Slots in a class break (after InFocus's final, until the night before the first class back) are
 * created CANCELED, so Google Calendar drops them too.
 */
export async function ensureUpcomingProducerMeetings(now = new Date()) {
  const { classBreaks, meetings } = await getProgramConfig();
  const slots = producerOccurrences(now, undefined, meetings);
  if (slots.length === 0) return 0;
  const breakKeys = slots.filter((slot) => isClassBreakNight(slot.occurrenceKey, classBreaks)).map((slot) => slot.occurrenceKey);
  const result = await prisma.meeting.createMany({
    data: slots.map((slot) => ({
      title: PRODUCER_SERIES.title,
      startsAt: slot.startsAt,
      durationMinutes: meetings.durationMinutes,
      seriesKey: PRODUCER_SERIES.seriesKey,
      occurrenceKey: slot.occurrenceKey,
      ...(breakKeys.includes(slot.occurrenceKey) ? { status: "CANCELED" as const } : {})
    })),
    skipDuplicates: true
  });
  if (breakKeys.length > 0) await cancelBreakSlots(breakKeys, meetings);
  return result.count;
}

/**
 * Break slots: cancel any still scheduled at its usual time (one moved by hand was meant to
 * happen and is left alone), then cancel each break slot on Google Calendar once. Its Google
 * instance is cancelled only if it isn't already, so repeat runs cost one read each.
 */
async function cancelBreakSlots(breakKeys: string[], meetings: MeetingPolicy) {
  const seriesKey = PRODUCER_SERIES.seriesKey;
  const rows = await prisma.meeting.findMany({
    where: { seriesKey, occurrenceKey: { in: breakKeys } },
    select: { id: true, occurrenceKey: true, startsAt: true, durationMinutes: true, status: true, calendarSequence: true }
  });
  const toCancel = rows.filter(
    (row) =>
      row.status === "SCHEDULED" &&
      row.occurrenceKey &&
      row.startsAt.getTime() === producerSlotStart(row.occurrenceKey, meetings).getTime() &&
      row.durationMinutes === meetings.durationMinutes
  );
  if (toCancel.length > 0) {
    await prisma.meeting.updateMany({
      where: { id: { in: toCancel.map((row) => row.id) }, status: "SCHEDULED" },
      data: { status: "CANCELED" }
    });
  }
  // Series slots never use calendarSequence (it marks one-off events), so here 0 means "this break
  // cancellation hasn't been queued for Google yet". Marking it keeps the queue to once per slot.
  const cancelled = new Set([...rows.filter((row) => row.status === "CANCELED"), ...toCancel]);
  const unsynced = [...cancelled].filter((row) => row.occurrenceKey && row.calendarSequence === 0);
  for (const row of unsynced) {
    await prisma.meeting.update({ where: { id: row.id }, data: { calendarSequence: { increment: 1 } } });
    await queueMeetingCalendar({ kind: "occurrence", occurrenceKey: row.occurrenceKey! });
  }
}

async function ensureUpcomingQuietly(now: Date) {
  try {
    await ensureUpcomingProducerMeetings(now);
  } catch (error) {
    console.error("Producer meeting schedule failed", error instanceof Error ? error.message : error);
  }
}

function hasNotEnded(row: { startsAt: Date; durationMinutes: number }, now: Date) {
  return row.startsAt.getTime() + row.durationMinutes * 60_000 > now.getTime();
}

export async function listMeetings(viewer: MeetingViewer, now = new Date()): Promise<MeetingListResponse> {
  await ensureUpcomingQuietly(now);
  const visible = visibleMeetingWhere(viewer);

  const [live, scheduled, past] = await Promise.all([
    prisma.meeting.findMany({
      where: { AND: [visible, { status: "LIVE" }] },
      orderBy: { startsAt: "asc" },
      select: meetingSummarySelect
    }),
    prisma.meeting.findMany({
      where: {
        AND: [
          visible,
          {
            status: "SCHEDULED",
            startsAt: {
              gte: new Date(now.getTime() - MAX_MEETING_DURATION_MS),
              lte: new Date(now.getTime() + UPCOMING_WINDOW_DAYS * DAY_MS)
            }
          }
        ]
      },
      orderBy: { startsAt: "asc" },
      select: meetingSummarySelect
    }),
    prisma.meeting.findMany({
      where: { AND: [visible, { status: "ENDED" }] },
      orderBy: { startsAt: "desc" },
      take: PAST_LIMIT,
      select: meetingSummarySelect
    })
  ]);

  // A scheduled slot stays "upcoming" until its planned end.
  return {
    live: live.map((row) => toMeetingSummary(row, viewer)),
    upcoming: scheduled.filter((row) => hasNotEnded(row, now)).map((row) => toMeetingSummary(row, viewer)),
    past: past.map((row) => toMeetingSummary(row, viewer)),
    canCreateInviteOnly: isMeetingExec(viewer.role)
  };
}

export async function getMeetingDetail(viewer: MeetingViewer, meetingId: string) {
  const row = await prisma.meeting.findUnique({ where: { id: meetingId }, select: meetingDetailSelect });
  assertCanSeeMeeting(viewer, row);
  return toMeetingDetail(row, viewer, await meetingPeopleByIds(row.inviteeUserIds));
}

/**
 * Stable link for the recurring Producer meeting (/meet/producers): the live occurrence, else the
 * next scheduled one that hasn't ended. Null when there is none.
 */
export async function resolveProducerSeriesMeetingId(now = new Date()) {
  await ensureUpcomingQuietly(now);
  const seriesKey = PRODUCER_SERIES.seriesKey;
  const live = await prisma.meeting.findFirst({
    where: { seriesKey, status: "LIVE" },
    orderBy: { startsAt: "desc" },
    select: { id: true }
  });
  if (live) return live.id;

  // Everyone just left (an EMPTY end): it can still be picked up again for 15 minutes.
  const reopenable = await prisma.meeting.findFirst({
    where: { seriesKey, status: "ENDED", endedReason: "EMPTY", endedAt: { gte: new Date(now.getTime() - REOPEN_WINDOW_MS) } },
    orderBy: { endedAt: "desc" },
    select: { id: true }
  });
  if (reopenable) return reopenable.id;

  const scheduled = await prisma.meeting.findMany({
    where: { seriesKey, status: "SCHEDULED", startsAt: { gte: new Date(now.getTime() - MAX_MEETING_DURATION_MS) } },
    orderBy: { startsAt: "asc" },
    take: 10,
    select: { id: true, startsAt: true, durationMinutes: true }
  });
  return scheduled.find((row) => hasNotEnded(row, now))?.id ?? null;
}

export async function getProducerSeriesCurrent(viewer: MeetingViewer, now = new Date()) {
  const id = await resolveProducerSeriesMeetingId(now);
  if (!id) throw new Error("NOT_FOUND");
  const row = await prisma.meeting.findUniqueOrThrow({ where: { id }, select: meetingSummarySelect });
  return toMeetingSummary(row, viewer);
}
