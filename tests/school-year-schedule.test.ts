import { describe, expect, it } from "vitest";
import { DEFAULT_CLASS_POLICY } from "@/src/lib/class-policy";
import { masterCalendarStartMonth, parseMasterCalendarMonthParam } from "@/src/lib/master-calendar-month";
import { paCalendarStart } from "@/src/lib/pa-script";
import { reviewRemindersPaused } from "@/src/lib/package-review-reminders";
import {
  FIRST_PARTICIPATION_DATE,
  FIRST_SHOW_DATE,
  defaultKindForDateKey,
  earliestFirstShowDate,
  firstParticipationDateFor,
  isParticipationGradeable,
  participationPointsForDate,
  type ScheduleYear
} from "@/src/lib/school-schedule";
import { listShowDatesThrough } from "@/src/lib/show-assignment";

const thisYear: ScheduleYear = { firstDay: "2026-08-13", lastDay: "2027-06-03", firstShowDate: "2026-09-04" };
const nextYear: ScheduleYear = { firstDay: "2027-08-12", lastDay: "2028-06-01", firstShowDate: "2027-09-03" };
const policy = { schoolYears: [thisYear, nextYear] };
const utc = (dateKey: string) => new Date(`${dateKey}T00:00:00Z`);

describe("first participation day", () => {
  it("is the first Tuesday or Thursday class after the first week of school", () => {
    expect(firstParticipationDateFor(thisYear)).toBe("2026-08-18");
    expect(firstParticipationDateFor(DEFAULT_CLASS_POLICY.schoolYears[0])).toBe(FIRST_PARTICIPATION_DATE);
    // 2027–28 starts Thu Aug 12, so Tue Aug 17.
    expect(firstParticipationDateFor(nextYear)).toBe("2027-08-17");
    // A year starting on a Monday skips that whole week.
    expect(firstParticipationDateFor({ ...nextYear, firstDay: "2027-08-09" })).toBe("2027-08-17");
    // Holidays are skipped.
    expect(firstParticipationDateFor(nextYear, (date) => date === "2027-08-17")).toBe("2027-08-19");
  });

  it("uses the school year's own date when set", () => {
    expect(firstParticipationDateFor({ ...nextYear, firstParticipationDate: "2027-08-24" })).toBe("2027-08-24");
  });

  it("decides gradeability per school year", () => {
    expect(isParticipationGradeable("2026-08-17")).toBe(false);
    expect(isParticipationGradeable("2026-08-18")).toBe(true);
    expect(isParticipationGradeable("2027-08-12", policy)).toBe(false);
    expect(isParticipationGradeable("2027-08-17", policy)).toBe(true);
    expect(isParticipationGradeable("2027-06-01", policy)).toBe(true);
    expect(participationPointsForDate(utc("2027-08-12"), null, policy)).toBe(0);
    expect(participationPointsForDate(utc("2027-08-17"), null, policy)).toBe(20);
  });
});

describe("first show per school year", () => {
  it("keeps Wednesdays and Fridays before a year's first show off the air", () => {
    expect(defaultKindForDateKey("2027-09-01")).toBe("SHOW");
    expect(defaultKindForDateKey("2027-09-01", policy)).toBe("NONE");
    expect(defaultKindForDateKey("2027-09-03", policy)).toBe("SHOW");
    expect(defaultKindForDateKey("2026-09-02", policy)).toBe("NONE");
  });

  it("starts show lists at the earliest configured first show", () => {
    expect(earliestFirstShowDate()).toBe(FIRST_SHOW_DATE);
    expect(earliestFirstShowDate({ schoolYears: [nextYear] })).toBe("2027-09-03");
    expect(listShowDatesThrough("2027-09-10", null, { schoolYears: [nextYear] })).toEqual(["2027-09-03", "2027-09-08", "2027-09-10"]);
  });

  it("starts the Master Calendar at the first show's month", () => {
    expect(masterCalendarStartMonth()).toBe("2026-09");
    expect(masterCalendarStartMonth({ schoolYears: [nextYear] })).toBe("2027-09");
    expect(parseMasterCalendarMonthParam("2027-05", "2027-10", "2027-09")).toBe("2027-09");
  });
});

describe("PA calendar start", () => {
  it("is the current school year's first day", () => {
    expect(paCalendarStart("2026-08-01")).toBe("2026-08-13");
    expect(paCalendarStart("2026-08-01", policy)).toBe("2026-08-13");
    expect(paCalendarStart("2027-06-10", policy)).toBe("2027-08-12");
    expect(paCalendarStart("2029-01-01", policy)).toBe("2027-08-12");
  });
});

describe("review reminder pauses", () => {
  const at = (iso: string) => new Date(iso);

  it("pause over every full week off and its weekends", () => {
    // Winter break 2026: Sat Dec 19 to Sun Jan 3.
    expect(reviewRemindersPaused(at("2026-12-19T08:00:00Z"))).toBe(true);
    expect(reviewRemindersPaused(at("2027-01-03T20:00:00Z"))).toBe(true);
    expect(reviewRemindersPaused(at("2027-01-04T20:00:00Z"))).toBe(false);
    // Spring break 2027.
    expect(reviewRemindersPaused(at("2027-04-07T20:00:00Z"))).toBe(true);
  });

  it("don't pause for a single holiday", () => {
    expect(reviewRemindersPaused(at("2026-11-11T20:00:00Z"))).toBe(false);
  });

  it("read days off from the calendar", () => {
    const off = new Set(["2027-11-22", "2027-11-23", "2027-11-24", "2027-11-25", "2027-11-26"]);
    const isDayOff = (date: string) => off.has(date);
    expect(reviewRemindersPaused(at("2027-11-20T20:00:00Z"), isDayOff)).toBe(true);
    expect(reviewRemindersPaused(at("2027-11-28T20:00:00Z"), isDayOff)).toBe(true);
    expect(reviewRemindersPaused(at("2027-11-19T20:00:00Z"), isDayOff)).toBe(false);
    expect(reviewRemindersPaused(at("2027-11-29T20:00:00Z"), isDayOff)).toBe(false);
  });
});
