import { describe, expect, it } from "vitest";
import { classBreaksFrom, isClassBreakNight } from "@/src/lib/class-breaks";
import { isSeededHoliday } from "@/src/lib/school-schedule";
import {
  parsePalyClassSessions,
  parsePalyNoPeriodOneDates,
  parsePalyPeriodFinalDates
} from "@/src/server/paly-bell-schedule";

function calendar(...events: string[]) {
  return ["BEGIN:VCALENDAR", "VERSION:2.0", ...events.map((event) => `BEGIN:VEVENT\n${event}\nEND:VEVENT`), "END:VCALENDAR"].join("\r\n");
}

function day(uid: string, date: string, next: string, rest: string) {
  return `UID:${uid}\nDTSTART;VALUE=DATE:${date}\nDTEND;VALUE=DATE:${next}\n${rest}`;
}

// Shaped like Paly's December 2026 feed: a weekly Thursday rule that keeps running through
// winter break, then the finals days, then the first Tuesday back.
const feed = calendar(
  `UID:thursdays
DTSTART;VALUE=DATE:20261203
DTEND;VALUE=DATE:20261204
RRULE:FREQ=WEEKLY;BYDAY=TH;UNTIL=20270115T000000Z
SUMMARY:(0-4) Periods
DESCRIPTION:0 Period (7:55-8:50)1st Period (9:00-10:30)3rd Period (10:45-12:15)`,
  day("p1final", "20261215", "20261216", "SUMMARY:PRIMEs & Final (Period 1)\nDESCRIPTION:PRIME (9:00-10:00)Period 1 Final (11:55-1:55)"),
  day("p56", "20261216", "20261217", "SUMMARY:Finals Periods (5\\, 6)\nDESCRIPTION:Period 5 Final (9:00-11:00)Period 6 Final (11:40-1:40)"),
  day("p238", "20261217", "20261218", "SUMMARY:Finals Periods (2\\, 3\\, 8)\nDESCRIPTION:Period 2 Final (9:00-11:00)Period 3 Final (11:40-1:40)"),
  day("back", "20270105", "20270106", "SUMMARY:(0-4) Periods\nDESCRIPTION:1st Period (9:00-10:30)2nd Period (10:40-12:10)")
);

describe("parsePalyPeriodFinalDates", () => {
  it("finds the final for InFocus's period only", () => {
    expect(parsePalyPeriodFinalDates(feed)).toEqual(["2026-12-15"]);
    expect(parsePalyPeriodFinalDates(feed, 3)).toEqual(["2026-12-17"]);
    expect(parsePalyPeriodFinalDates(feed, 4)).toEqual([]);
  });

  it("doesn't confuse period 1 with a two-digit number", () => {
    const ics = calendar(day("x", "20261215", "20261216", "SUMMARY:Finals\nDESCRIPTION:Period 12 Final (9:00-11:00)"));
    expect(parsePalyPeriodFinalDates(ics, 1)).toEqual([]);
  });
});

describe("class sessions and no-class days follow the period", () => {
  it("reads a different period's times", () => {
    const sessions = parsePalyClassSessions(feed, "2026-12-03", "2026-12-04", 3);
    expect(sessions).toHaveLength(1);
    expect(sessions[0].date).toBe("2026-12-03");
    expect(parsePalyClassSessions(feed, "2026-12-15", "2026-12-16", 1).map((s) => s.date)).toEqual(["2026-12-15"]);
  });

  it("counts a day without the chosen period as no class", () => {
    expect(parsePalyNoPeriodOneDates(feed, 1)).not.toContain("2027-01-05");
    expect(parsePalyNoPeriodOneDates(feed, 3)).toContain("2027-01-05");
  });
});

describe("classBreaksFrom", () => {
  it("resumes at the first class after the final that isn't a holiday", () => {
    const classDates = parsePalyClassSessions(feed, "2026-12-15", "2027-02-01", 1).map((s) => s.date);
    // The weekly rule still lists Dec 24 and Dec 31 (winter break): those are days off.
    expect(classDates).toContain("2026-12-24");
    expect(classBreaksFrom({ finals: ["2026-12-15"], classDates, isDayOff: isSeededHoliday })).toEqual([
      { final: "2026-12-15", resume: "2027-01-05" }
    ]);
  });

  it("leaves resume empty when no class is listed yet", () => {
    expect(classBreaksFrom({ finals: ["2027-06-01"], classDates: [], isDayOff: () => false })).toEqual([
      { final: "2027-06-01", resume: null }
    ]);
  });
});

describe("isClassBreakNight", () => {
  const breaks = [{ final: "2026-12-15", resume: "2027-01-05" }];

  it("keeps meetings up to the night before the final", () => {
    expect(isClassBreakNight("2026-12-13", breaks)).toBe(false);
    expect(isClassBreakNight("2026-12-14", breaks)).toBe(false);
  });

  it("skips every night from the final to two nights before class", () => {
    for (const night of ["2026-12-16", "2026-12-20", "2026-12-21", "2026-12-23", "2026-12-27", "2026-12-28", "2026-12-30", "2027-01-03"]) {
      expect(isClassBreakNight(night, breaks)).toBe(true);
    }
  });

  it("resumes the night before the first class back", () => {
    expect(isClassBreakNight("2027-01-04", breaks)).toBe(false);
    expect(isClassBreakNight("2027-01-06", breaks)).toBe(false);
  });

  it("ends an open break after the search window", () => {
    const open = [{ final: "2027-06-01", resume: null }];
    expect(isClassBreakNight("2027-06-06", open)).toBe(true);
    expect(isClassBreakNight("2027-10-01", open)).toBe(false);
  });
});
