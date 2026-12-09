import { isClassBreakNight } from "@/src/lib/class-breaks";
import { PRODUCER_SERIES, isProducerMeetingDay, producerSlotStart } from "@/src/lib/meetings/schedule";
import { sameMeetingSchedule, type MeetingPolicy } from "@/src/lib/policy/meeting-policy";
import { prisma } from "@/src/lib/prisma";
import { queueMeetingCalendar } from "@/src/server/meetings-google-calendar";
import { ensureUpcomingProducerMeetings } from "@/src/server/meetings-schedule";
import { getProgramConfig } from "@/src/server/program-settings";

/**
 * Call after the meeting policy (days, time, length) is saved in Admin. Upcoming producer-series
 * slots that haven't started follow the new schedule:
 * - Slots still at their old usual time and length ("unmoved") on a day that stays: moved to the
 *   new time and length.
 * - Unmoved slots on a day that was dropped: cancelled.
 * - Cancelled slots on a day that was added back: scheduled again at the new time (not in a class break).
 * - Slots someone moved by hand are left as they are.
 * Then missing slots on new days are created and a Google Calendar "sync" is queued, which ends
 * the old Google series and starts one on the new schedule. Returns what changed.
 */
export async function applyMeetingPolicyChange(previous: MeetingPolicy, next: MeetingPolicy, now = new Date()) {
  const result = { retimed: 0, cancelled: 0, restored: 0, created: 0 };
  if (sameMeetingSchedule(previous, next)) return result;

  const { classBreaks } = await getProgramConfig();
  const rows = await prisma.meeting.findMany({
    where: { seriesKey: PRODUCER_SERIES.seriesKey, status: { in: ["SCHEDULED", "CANCELED"] }, startsAt: { gt: now } },
    select: { id: true, occurrenceKey: true, startsAt: true, durationMinutes: true, status: true }
  });

  for (const row of rows) {
    const key = row.occurrenceKey;
    if (!key) continue;
    const change = slotChange(row, key, previous, next, isClassBreakNight(key, classBreaks));
    // A new time that has already passed today: leave that slot alone.
    if (!change || ("startsAt" in change.data && change.data.startsAt.getTime() <= now.getTime())) continue;
    await prisma.meeting.update({ where: { id: row.id }, data: change.data });
    result[change.kind] += 1;
  }

  result.created = await ensureUpcomingProducerMeetings(now);
  await queueMeetingCalendar({ kind: "sync" });
  return result;
}

type SlotChange =
  | { kind: "cancelled"; data: { status: "CANCELED" } }
  | {
      kind: "retimed" | "restored";
      data: { startsAt: Date; durationMinutes: number; status?: "SCHEDULED"; reminder15SentAt: null; reminder5SentAt: null };
    };

/** What one upcoming series slot needs under the new schedule (null: leave it). Exported for tests. */
export function slotChange(
  row: { startsAt: Date; durationMinutes: number; status: string },
  occurrenceKey: string,
  previous: MeetingPolicy,
  next: MeetingPolicy,
  inClassBreak: boolean
): SlotChange | null {
  const keeps = isProducerMeetingDay(occurrenceKey, next);
  const retime = {
    startsAt: producerSlotStart(occurrenceKey, next),
    durationMinutes: next.durationMinutes,
    reminder15SentAt: null,
    reminder5SentAt: null
  };
  if (row.status === "CANCELED") {
    const added = keeps && !isProducerMeetingDay(occurrenceKey, previous);
    return added && !inClassBreak ? { kind: "restored", data: { ...retime, status: "SCHEDULED" } } : null;
  }
  const unmoved =
    row.startsAt.getTime() === producerSlotStart(occurrenceKey, previous).getTime() &&
    row.durationMinutes === previous.durationMinutes;
  if (!unmoved) return null;
  if (!keeps) return { kind: "cancelled", data: { status: "CANCELED" } };
  const same = retime.startsAt.getTime() === row.startsAt.getTime() && retime.durationMinutes === row.durationMinutes;
  return same ? null : { kind: "retimed", data: retime };
}
