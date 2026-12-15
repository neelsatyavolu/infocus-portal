import { describe, expect, it } from "vitest";
import type { CycleTab, TotalsRow } from "@/app/(app)/grade-editor/grade-editor-types";
import { classGradeStats, spread } from "@/app/(app)/grade-editor/grade-stats";

const cycles: CycleTab[] = [
  { cycleNumber: 1, focus: "Sports", finalCutDate: "2026-09-20" },
  { cycleNumber: 2, focus: "Arts", finalCutDate: "2026-10-20" }
];

function totalsRow(overrides: Partial<TotalsRow> = {}): TotalsRow {
  return {
    participationEarned: 10,
    participationPossible: 10,
    userId: "abby",
    name: "Abby Example",
    email: "abby@example.edu",
    notes: "",
    cycleTotals: [
      { finalCutState: null, cycleNumber: 1, totalPoints: 50, missing: false, counted: true },
      { finalCutState: null, cycleNumber: 2, totalPoints: 50, missing: false, counted: true }
    ],
    checkInPoints: 40,
    checkInPossible: 40,
    livestreamPoints: null,
    livestreamHours: 0,
    portfolioPoints: null,
    associate: false,
    gradedCycles: null,
    ...overrides
  };
}

describe("spread", () => {
  it("returns nulls for no values", () => {
    expect(spread([])).toEqual({ count: 0, average: null, median: null, high: null, low: null });
  });

  it("finds the average, even-count median, high and low", () => {
    expect(spread([60, 80, 90, 100])).toEqual({ count: 4, average: 82.5, median: 85, high: 100, low: 60 });
  });
});

describe("classGradeStats", () => {
  const rows = [
    totalsRow(),
    totalsRow({
      userId: "otto",
      name: "Otto Example",
      participationEarned: 0,
      checkInPoints: 0,
      cycleTotals: [
        { finalCutState: null, cycleNumber: 1, totalPoints: 0, missing: true, counted: true },
        { finalCutState: null, cycleNumber: 2, totalPoints: null, missing: false, counted: true }
      ]
    })
  ];

  it("counts reporters, letters and who is below 70%", () => {
    const stats = classGradeStats(rows, cycles, 40);
    expect(stats.reporterCount).toBe(2);
    expect(stats.total.count).toBe(2);
    expect(stats.letters.find((entry) => entry.letter === "A")?.count).toBe(1);
    expect(stats.belowC.map((entry) => entry.userId)).toEqual(["otto"]);
    expect(stats.top[0].userId).toBe("abby");
  });

  it("averages each cycle's scored Final Cuts and counts misses", () => {
    const [first, second] = classGradeStats(rows, cycles, 40).cycles;
    expect(first).toMatchObject({ cycleNumber: 1, scoredCount: 2, missedCount: 1, averagePoints: 25, averagePercent: 50 });
    expect(second).toMatchObject({ scoredCount: 1, missedCount: 0, averagePoints: 50, averagePercent: 100 });
  });

  it("leaves cycles an executive did not count out of the cycle average", () => {
    const row = totalsRow({
      cycleTotals: [
        { finalCutState: null, cycleNumber: 1, totalPoints: 10, missing: false, counted: false },
        { finalCutState: null, cycleNumber: 2, totalPoints: 50, missing: false, counted: true }
      ]
    });
    expect(classGradeStats([row], cycles, 40).cycles[0].scoredCount).toBe(0);
  });

  it("skips ungraded categories in their averages", () => {
    const stats = classGradeStats(rows, cycles, 40);
    const livestream = stats.categories.find((entry) => entry.label === "Livestream");
    const participation = stats.categories.find((entry) => entry.label === "Participation");
    expect(livestream).toEqual({ label: "Livestream", average: null, count: 0 });
    expect(participation?.average).toBe(50);
  });
});
