import { describe, expect, it } from "vitest";
import {
  capacityTone,
  livestreamCreditFraction,
  livestreamMaxPoints,
  livestreamPointsFromHours,
  livestreamPointsFromManagedCount,
  livestreamProgress,
  livestreamRequiredHours,
  REQUIRED_LIVESTREAM_HOURS,
  semesterBounds,
  semesterForDate,
  upcomingLivestreamsFirst
} from "@/src/lib/livestream";
import { DEFAULT_CLASS_POLICY, type ClassPolicy } from "@/src/lib/class-policy";
import { DEFAULT_GRADING_POLICY } from "@/src/lib/policy/grading-policy";

const MAX_LIVESTREAM_POINTS = livestreamMaxPoints();

/** The fixed-date rule semesters used before they were read from the school years. */
function fixedDateSemester(date: Date) {
  const y = date.getUTCFullYear();
  const m = date.getUTCMonth() + 1;
  const d = date.getUTCDate();
  if (m === 1 && d < 5) return semesterBounds(y - 1, 1, { schoolYears: [], classBreaks: [] });
  if (m < 8 || (m === 8 && d < 13)) return semesterBounds(y - 1, 2, { schoolYears: [], classBreaks: [] });
  return semesterBounds(y, 1, { schoolYears: [], classBreaks: [] });
}

function key(date: Date) {
  return date.toISOString().slice(0, 10);
}

function withPolicy(patch: Partial<ClassPolicy>): ClassPolicy {
  return { ...DEFAULT_CLASS_POLICY, ...patch };
}

describe("livestream semester windows", () => {
  it("maps mid-fall to S1", () => {
    const s = semesterForDate(new Date(Date.UTC(2025, 9, 1))); // Oct 1
    expect(s.term).toBe(1);
    expect(s.academicYearStart).toBe(2025);
    expect(s.label).toBe("2025-26 S1");
  });

  it("maps mid-spring to S2", () => {
    const s = semesterForDate(new Date(Date.UTC(2026, 2, 15))); // Mar 15
    expect(s.term).toBe(2);
    expect(s.academicYearStart).toBe(2025);
    expect(s.label).toBe("2025-26 S2");
  });

  it("uses S1 bounds Aug 13 – Dec 18", () => {
    const s = semesterBounds(2025, 1);
    expect(s.start.toISOString().slice(0, 10)).toBe("2025-08-13");
    expect(s.end.toISOString().slice(0, 10)).toBe("2025-12-18");
  });

  it("uses S2 bounds Jan 5 – Jun 3", () => {
    const s = semesterBounds(2025, 2);
    expect(s.start.toISOString().slice(0, 10)).toBe("2026-01-05");
    expect(s.end.toISOString().slice(0, 10)).toBe("2026-06-03");
  });

  it("keeps winter break (Jan 1–4) on prior S1", () => {
    const s = semesterForDate(new Date(Date.UTC(2026, 0, 2)));
    expect(s.term).toBe(1);
    expect(s.academicYearStart).toBe(2025);
  });

  it("keeps summer after S2 on prior S2", () => {
    const s = semesterForDate(new Date(Date.UTC(2026, 6, 1))); // Jul 1
    expect(s.term).toBe(2);
    expect(s.academicYearStart).toBe(2025);
  });
});

describe("semesters from the configured school years", () => {
  const breaks = [
    { final: "2026-12-16", resume: "2027-01-05" },
    { final: "2027-06-02", resume: "2027-08-12" }
  ];

  it("gives 2026-27 the same semester as before for every day Aug 2026 – Aug 2027", () => {
    const policies = [DEFAULT_CLASS_POLICY, withPolicy({ classBreaks: breaks })];
    for (const policy of policies) {
      for (let t = Date.UTC(2026, 7, 1); t <= Date.UTC(2027, 7, 31); t += 86_400_000) {
        for (const hour of [0, 12, 23]) {
          const date = new Date(t + hour * 3_600_000);
          const expected = fixedDateSemester(date);
          const actual = semesterForDate(date, policy);
          expect([actual.label, key(actual.start), key(actual.end)]).toEqual([
            expected.label,
            key(expected.start),
            key(expected.end)
          ]);
        }
      }
    }
  });

  it("ends S1 on the Friday of the December finals week and starts S2 at the first class back", () => {
    const policy = withPolicy({ classBreaks: [{ final: "2026-12-15", resume: "2027-01-06" }] });
    expect(key(semesterBounds(2026, 1, policy).end)).toBe("2026-12-18");
    expect(key(semesterBounds(2026, 2, policy).start)).toBe("2027-01-06");
    expect(semesterForDate(new Date(Date.UTC(2027, 0, 5)), policy).label).toBe("2026-27 S1");
  });

  it("uses the year's own first and last day and explicit semester dates", () => {
    const policy = withPolicy({
      schoolYears: [
        ...DEFAULT_CLASS_POLICY.schoolYears,
        {
          firstDay: "2027-08-11",
          lastDay: "2028-06-01",
          firstShowDate: "2027-09-01",
          semesterOneEnd: "2027-12-17",
          semesterTwoStart: "2028-01-04",
          source: "manual"
        }
      ]
    });
    expect(semesterForDate(new Date(Date.UTC(2027, 7, 10)), policy).label).toBe("2026-27 S2");
    expect(semesterForDate(new Date(Date.UTC(2027, 7, 11)), policy).label).toBe("2027-28 S1");
    expect(key(semesterBounds(2027, 1, policy).end)).toBe("2027-12-17");
    expect(semesterForDate(new Date(Date.UTC(2028, 0, 3)), policy).label).toBe("2027-28 S1");
    expect(semesterForDate(new Date(Date.UTC(2028, 0, 4)), policy).label).toBe("2027-28 S2");
    expect(key(semesterBounds(2027, 2, policy).end)).toBe("2028-06-01");
  });

  it("falls back to the fixed dates for a year nobody set up", () => {
    const s1 = semesterBounds(2030, 1);
    const s2 = semesterBounds(2030, 2);
    expect([key(s1.start), key(s1.end), key(s2.start), key(s2.end)]).toEqual([
      "2030-08-13",
      "2030-12-18",
      "2031-01-05",
      "2031-06-03"
    ]);
  });
});

describe("livestream hour credit", () => {
  it("requires 8 hours for full credit", () => {
    expect(REQUIRED_LIVESTREAM_HOURS).toBe(8);
    expect(livestreamCreditFraction(8)).toBe(1);
    expect(livestreamPointsFromHours(8)).toBe(MAX_LIVESTREAM_POINTS);
  });

  it("scales partially — 4 hours is 50%", () => {
    expect(livestreamCreditFraction(4)).toBe(0.5);
    expect(livestreamPointsFromHours(4)).toBe(MAX_LIVESTREAM_POINTS / 2);
  });

  it("caps above 8 hours", () => {
    expect(livestreamCreditFraction(12)).toBe(1);
    expect(livestreamPointsFromHours(12)).toBe(MAX_LIVESTREAM_POINTS);
  });

  it("treats zero / negative as no credit", () => {
    expect(livestreamPointsFromHours(0)).toBe(0);
    expect(livestreamPointsFromHours(-1)).toBe(0);
  });

  it("defaults to 40 points at 5 per hour", () => {
    expect(MAX_LIVESTREAM_POINTS).toBe(40);
    expect(livestreamRequiredHours()).toBe(8);
  });

  it("reads hours and points per hour from the grading policy", () => {
    const policy = withPolicy({
      grading: { ...DEFAULT_GRADING_POLICY, livestream: { requiredHours: 10, pointsPerHour: 3, capacity: 6 } }
    });
    expect(livestreamRequiredHours(policy)).toBe(10);
    expect(livestreamMaxPoints(policy)).toBe(30);
    expect(livestreamCreditFraction(5, policy)).toBe(0.5);
    expect(livestreamPointsFromHours(5, policy)).toBe(15);
    expect(livestreamPointsFromHours(20, policy)).toBe(30);
    expect(livestreamPointsFromManagedCount(2, policy)).toBe(15);
  });
});

describe("livestreamProgress", () => {
  it("counts managed livestreams for an appointed manager, not hours", () => {
    expect(livestreamProgress({ hours: 3, requiredHours: 8, managedCount: 5 })).toEqual({
      done: 5,
      required: 4,
      unit: "managed"
    });
  });

  it("counts hours for everyone else", () => {
    expect(livestreamProgress({ hours: 3, requiredHours: 8, managedCount: null })).toEqual({
      done: 3,
      required: 8,
      unit: "hours"
    });
    expect(livestreamProgress({ hours: 3, requiredHours: 8, managedCount: undefined }).unit).toBe("hours");
  });
});

describe("capacity tone", () => {
  it("marks full, one open, and 2+ open", () => {
    expect(capacityTone(4, 4)).toBe("full");
    expect(capacityTone(3, 4)).toBe("one");
    expect(capacityTone(1, 4)).toBe("open");
  });
});

describe("upcomingLivestreamsFirst", () => {
  it("moves events from earlier days below today and later, keeping date order", () => {
    const now = new Date(2026, 8, 23, 17, 0);
    const events = [
      { id: "sep18", startsAt: new Date(2026, 8, 18, 18, 0).toISOString() },
      { id: "sep22", startsAt: new Date(2026, 8, 22, 17, 30).toISOString() },
      { id: "today-earlier", startsAt: new Date(2026, 8, 23, 9, 0).toISOString() },
      { id: "sep24", startsAt: new Date(2026, 8, 24, 17, 0).toISOString() }
    ];
    expect(upcomingLivestreamsFirst(events, now).map((event) => event.id)).toEqual([
      "today-earlier",
      "sep24",
      "sep18",
      "sep22"
    ]);
  });
});
