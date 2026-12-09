import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ find: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn() }));
vi.mock("@/src/lib/prisma", () => ({
  prisma: { schoolCalendarDay: { findMany: m.find, createMany: m.create, updateMany: m.update, deleteMany: m.remove } }
}));

import { holidayLabel, isNoSchoolEvent, parsePalySchoolHolidays, planSchoolHolidaySync } from "@/src/lib/school-holidays";
import { applySchoolHolidays } from "@/src/server/school-holidays-sync";

function calendar(...events: string[]) {
  return ["BEGIN:VCALENDAR", "VERSION:2.0", ...events.map((event) => `BEGIN:VEVENT\n${event}\nEND:VEVENT`), "END:VCALENDAR"].join("\r\n");
}

function event(uid: string, start: string, end: string, summary: string, rest = "") {
  return `UID:${uid}\nDTSTART;VALUE=DATE:${start}\nDTEND;VALUE=DATE:${end}\nSUMMARY:${summary}${rest ? `\n${rest}` : ""}`;
}

// Shaped like Paly's main calendar: duplicate entries, multi-day and repeating breaks, unrelated events.
const feed = calendar(
  event("mlk", "20270118", "20270119", "No School - Martin Luther King Jr. Day"),
  event("mlk-plain", "20270118", "20270119", "No School"),
  event("tg", "20271122", "20271123", "No School - Thanksgiving Break", "RRULE:FREQ=DAILY;UNTIL=20271126T000000Z;INTERVAL=1"),
  event("tg-clone", "20271122", "20271127", "No School - Thanksgiving Break CLONE", "RRULE:FREQ=WEEKLY;UNTIL=20261128T000000Z;INTERVAL=1;BYDAY=MO,TU,WE,TH,FR"),
  event("spring", "20280410", "20280415", "Spring Break"),
  event("work", "20280103", "20280104", "Teacher Work Day - Grades 9-12"),
  event("local", "20270430", "20270501", "No School - Local Holiday"),
  event("july4", "20270704", "20270705", "Holiday - Independence Day"),
  event("football", "20270430", "20270501", "Stanford Football Parking Lot"),
  event("last", "20270603", "20270604", "Early Release Day - Last Day of School"),
  event("first", "20270812", "20270813", "First Day of School 2027-28 School Year"),
  event("camp", "20270405", "20270406", "Spring Break Basketball Camp"),
  event("off", "20270301", "20270302", "No School", "STATUS:CANCELLED")
);

describe("no-school days in Paly's school calendar", () => {
  it("reads holidays, breaks and staff days on weekdays, with the most specific name", () => {
    expect(parsePalySchoolHolidays(feed)).toEqual([
      { date: "2027-01-18", label: "Martin Luther King Jr. Day" },
      { date: "2027-04-30", label: "Local Holiday" },
      { date: "2027-11-22", label: "Thanksgiving Break" },
      { date: "2027-11-23", label: "Thanksgiving Break" },
      { date: "2027-11-24", label: "Thanksgiving Break" },
      { date: "2027-11-25", label: "Thanksgiving Break" },
      { date: "2027-11-26", label: "Thanksgiving Break" },
      { date: "2028-01-03", label: "Teacher Work Day - Grades 9-12" },
      { date: "2028-04-10", label: "Spring Break" },
      { date: "2028-04-11", label: "Spring Break" },
      { date: "2028-04-12", label: "Spring Break" },
      { date: "2028-04-13", label: "Spring Break" },
      { date: "2028-04-14", label: "Spring Break" }
    ]);
  });

  it("tells no-school events from other school events", () => {
    expect(isNoSchoolEvent("No School - Staff Development Day")).toBe(true);
    expect(isNoSchoolEvent("Winter Break")).toBe(true);
    expect(isNoSchoolEvent("Staff Work Day")).toBe(true);
    expect(isNoSchoolEvent("Last Day of School")).toBe(false);
    expect(isNoSchoolEvent("Holiday Choir Concert")).toBe(false);
    expect(holidayLabel("No School")).toBe("No School");
    expect(holidayLabel("No School - Winter Break CLONE")).toBe("Winter Break");
  });

  it("rejects a response that isn't a calendar", () => {
    expect(() => parsePalySchoolHolidays("BEGIN:VEVENT\nEND:VEVENT")).toThrow();
  });
});

describe("planning the school-calendar holidays", () => {
  const holidays = [
    { date: "2026-11-11", label: "Veterans's Day" }, // built-in 2026–27 holiday: keeps its own entry
    { date: "2027-04-29", label: "Past" },
    { date: "2027-04-30", label: "Local Holiday" },
    { date: "2027-05-03", label: "Hand-set" },
    { date: "2027-05-04", label: "Finals" },
    { date: "2027-05-05", label: "Summer" },
    { date: "2027-05-06", label: "No class" }
  ];
  const existing = [
    { date: "2027-05-03", source: "manual" },
    { date: "2027-05-04", source: "feed" },
    { date: "2027-05-05", source: "config" },
    { date: "2027-05-06", source: "bell" },
    { date: "2027-04-01", source: "school-feed" },
    { date: "2027-05-10", source: "school-feed" }
  ];

  it("writes upcoming holidays over generated days, never over hand-set or finals days, and drops cancelled ones", () => {
    const plan = planSchoolHolidaySync({ holidays, existing, today: "2027-04-30" });
    expect(plan.upsert.map((day) => day.date)).toEqual(["2027-04-30", "2027-05-05", "2027-05-06"]);
    expect(plan.remove).toEqual(["2027-05-10"]);
  });

  it("changes nothing when the feed lists no holidays", () => {
    expect(planSchoolHolidaySync({ holidays: [], existing, today: "2027-04-30" })).toEqual({ upsert: [], remove: [] });
  });
});

describe("applying the school-calendar holidays", () => {
  beforeEach(() => {
    Object.values(m).forEach((mock) => mock.mockReset().mockResolvedValue({ count: 0 }));
    m.find.mockResolvedValue([{ date: "2027-11-22", source: "bell" }]);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("writes HOLIDAY rows named after the event, one update per name", async () => {
    const result = await applySchoolHolidays(feed, new Date("2027-11-01T19:00:00Z"));
    expect(result).toMatchObject({ written: 11, removed: 0 });
    expect(m.create.mock.calls[0][0].data[0]).toEqual({
      date: "2027-11-22",
      label: "Thanksgiving Break",
      kind: "HOLIDAY",
      source: "school-feed"
    });
    expect(m.update).toHaveBeenCalledWith({
      where: { date: { in: ["2027-11-22", "2027-11-23", "2027-11-24", "2027-11-25", "2027-11-26"] }, source: { in: ["school-feed", "config", "bell"] } },
      data: { kind: "HOLIDAY", label: "Thanksgiving Break", source: "school-feed" }
    });
    expect(m.update).toHaveBeenCalledTimes(3);
  });
});
