import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findMany: vi.fn(),
  update: vi.fn(),
  ensure: vi.fn(),
  queue: vi.fn(),
  classBreaks: [] as { final: string; resume: string }[]
}));

vi.mock("@/src/lib/prisma", () => ({ prisma: { meeting: { findMany: mocks.findMany, update: mocks.update } } }));
vi.mock("@/src/server/meetings-schedule", () => ({ ensureUpcomingProducerMeetings: mocks.ensure }));
vi.mock("@/src/server/meetings-google-calendar", () => ({ queueMeetingCalendar: mocks.queue }));
vi.mock("@/src/server/program-settings", () => ({ getProgramConfig: async () => ({ classBreaks: mocks.classBreaks }) }));

import { isProducerMeetingDay, meetingPolicyTime, producerOccurrences, producerSlotStart } from "@/src/lib/meetings/schedule";
import { DEFAULT_MEETING_POLICY, meetingPolicySchema, sameMeetingSchedule } from "@/src/lib/policy/meeting-policy";
import { applyMeetingPolicyChange, slotChange } from "@/src/server/meetings-policy-change";

const OLD = DEFAULT_MEETING_POLICY; // Sun, Mon, Wed 21:15, 60 min
const NEW = meetingPolicySchema.parse({ weekdays: [0, 2], time: "19:30", durationMinutes: 45 }); // Sun, Tue 19:30, 45 min
const NOW = new Date("2026-10-03T19:00:00.000Z"); // Sat Oct 3, noon Pacific

describe("schedule helpers with a configured policy", () => {
  it("defaults to the 2026–27 schedule", () => {
    expect(OLD).toEqual({ weekdays: [0, 1, 3], time: "21:15", durationMinutes: 60 });
    expect(meetingPolicyTime()).toEqual({ hour: 21, minute: 15 });
    expect(producerSlotStart("2026-10-04").toISOString()).toBe("2026-10-05T04:15:00.000Z");
  });

  it("yields slots on the configured days at the configured Pacific time", () => {
    const slots = producerOccurrences(NOW, 7, NEW);
    expect(slots).toEqual([
      { occurrenceKey: "2026-10-04", startsAt: new Date("2026-10-05T02:30:00.000Z") },
      { occurrenceKey: "2026-10-06", startsAt: new Date("2026-10-07T02:30:00.000Z") }
    ]);
    expect(producerSlotStart("2026-12-06", NEW).toISOString()).toBe("2026-12-07T03:30:00.000Z"); // PST
    expect(isProducerMeetingDay("2026-10-05", NEW)).toBe(false);
  });

  it("compares schedules ignoring day order", () => {
    expect(sameMeetingSchedule(OLD, { ...OLD, weekdays: [3, 0, 1] })).toBe(true);
    expect(sameMeetingSchedule(OLD, { ...OLD, time: "21:30" })).toBe(false);
  });
});

describe("slotChange", () => {
  const unmoved = (key: string) => ({ startsAt: producerSlotStart(key, OLD), durationMinutes: 60, status: "SCHEDULED" });

  it("retimes an unmoved slot on a day that stays", () => {
    const change = slotChange(unmoved("2026-10-04"), "2026-10-04", OLD, NEW, false);
    expect(change).toMatchObject({ kind: "retimed", data: { startsAt: new Date("2026-10-05T02:30:00.000Z"), durationMinutes: 45 } });
  });

  it("cancels an unmoved slot on a dropped day", () => {
    expect(slotChange(unmoved("2026-10-05"), "2026-10-05", OLD, NEW, false)).toEqual({ kind: "cancelled", data: { status: "CANCELED" } });
  });

  it("leaves a slot someone moved by hand", () => {
    const moved = { startsAt: new Date("2026-10-05T05:00:00.000Z"), durationMinutes: 60, status: "SCHEDULED" };
    expect(slotChange(moved, "2026-10-04", OLD, NEW, false)).toBeNull();
  });

  it("schedules a cancelled slot again on a day that was added, unless it's in a class break", () => {
    const cancelled = { ...unmoved("2026-10-06"), status: "CANCELED" };
    expect(slotChange(cancelled, "2026-10-06", OLD, NEW, false)).toMatchObject({ kind: "restored", data: { status: "SCHEDULED" } });
    expect(slotChange(cancelled, "2026-10-06", OLD, NEW, true)).toBeNull();
    // A cancelled slot on a day that was already in the schedule stays cancelled.
    expect(slotChange({ ...unmoved("2026-10-04"), status: "CANCELED" }, "2026-10-04", OLD, NEW, false)).toBeNull();
  });
});

describe("applyMeetingPolicyChange", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.update.mockResolvedValue({});
    mocks.ensure.mockResolvedValue(2);
  });

  it("does nothing when the schedule didn't change", async () => {
    expect(await applyMeetingPolicyChange(OLD, { ...OLD }, NOW)).toEqual({ retimed: 0, cancelled: 0, restored: 0, created: 0 });
    expect(mocks.findMany).not.toHaveBeenCalled();
    expect(mocks.queue).not.toHaveBeenCalled();
  });

  it("updates upcoming slots, creates the new days' slots and queues a Google Calendar sync", async () => {
    mocks.findMany.mockResolvedValue([
      { id: "m1", occurrenceKey: "2026-10-04", startsAt: producerSlotStart("2026-10-04"), durationMinutes: 60, status: "SCHEDULED" },
      { id: "m2", occurrenceKey: "2026-10-05", startsAt: producerSlotStart("2026-10-05"), durationMinutes: 60, status: "SCHEDULED" },
      { id: "m3", occurrenceKey: "2026-10-07", startsAt: new Date("2026-10-08T05:00:00.000Z"), durationMinutes: 60, status: "SCHEDULED" }
    ]);
    const result = await applyMeetingPolicyChange(OLD, NEW, NOW);
    expect(result).toEqual({ retimed: 1, cancelled: 1, restored: 0, created: 2 });
    expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "m1" } }));
    expect(mocks.update).toHaveBeenCalledWith({ where: { id: "m2" }, data: { status: "CANCELED" } });
    expect(mocks.update).toHaveBeenCalledTimes(2);
    expect(mocks.ensure).toHaveBeenCalledWith(NOW);
    expect(mocks.queue).toHaveBeenCalledWith({ kind: "sync" });
  });

  it("never moves a slot to a time that has already passed", async () => {
    // Sun Oct 4 at 8 PM Pacific: the new 7:30 PM time is over, the old 9:15 PM one isn't.
    const now = new Date("2026-10-05T03:00:00.000Z");
    mocks.findMany.mockResolvedValue([
      { id: "m1", occurrenceKey: "2026-10-04", startsAt: producerSlotStart("2026-10-04"), durationMinutes: 60, status: "SCHEDULED" }
    ]);
    expect((await applyMeetingPolicyChange(OLD, NEW, now)).retimed).toBe(0);
    expect(mocks.update).not.toHaveBeenCalled();
  });
});
