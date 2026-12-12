import { describe, expect, it } from "vitest";
import {
  latestCycleEstimate,
  packageSlotsLeft,
  projectOverflow,
  projectYearPackages
} from "@/src/lib/publishing-queue-projection";

const days = (dates: string[], special: string[] = []) => dates.map((date) => ({ date, special: special.includes(date) }));

describe("projected overflow", () => {
  it("estimates from the newest cycle with packages, even one still under way", () => {
    expect(
      latestCycleEstimate([
        { cycleNumber: 1, packages: 12, finished: true },
        { cycleNumber: 3, packages: 25, finished: false },
        { cycleNumber: 2, packages: 17, finished: true },
        { cycleNumber: 4, packages: 0, finished: false }
      ])
    ).toEqual({ cycleNumber: 3, packages: 25 });
    expect(latestCycleEstimate([])).toBeNull();
  });

  it("counts finished cycles as made and the rest as at least the estimate", () => {
    const cycles = [
      { cycleNumber: 1, packages: 12, finished: true },
      { cycleNumber: 2, packages: 17, finished: true },
      { cycleNumber: 3, packages: 20, finished: false }
    ];
    // 12 + 17 + 20 (cycle 3 under way, at the estimate) + 20 × 3
    expect(projectYearPackages(cycles, [1, 2, 3, 4, 5, 6], 20)).toBe(109);
    // Two cycles planned in semester 2 (stored 4 and 5).
    expect(projectYearPackages(cycles, [1, 2, 3, 4, 5], 20)).toBe(89);
  });

  it("takes lost shows off each semester, counting named or held shows toward them", () => {
    const fall = ["2026-12-02", "2026-12-04", "2026-12-09", "2026-12-11"];
    const spring = ["2027-01-08", "2027-01-13", "2027-01-15"];
    // Fall: 3 regular − (2 − 1 held) = 2. Spring: 3 regular − 2 = 1.
    expect(packageSlotsLeft(days([...fall, ...spring], ["2026-12-11"]), "2027-01-08")).toBe(3);
    // Three held shows in a semester already cover its lost shows.
    expect(packageSlotsLeft(days(fall, ["2026-12-02", "2026-12-04", "2026-12-09"]), "2027-01-08")).toBe(1);
    expect(packageSlotsLeft([], "2027-01-08")).toBe(0);
  });

  it("is what the year makes, less what aired, beyond the shows left", () => {
    const projection = projectOverflow({
      cycles: [
        { cycleNumber: 1, packages: 12, finished: true },
        { cycleNumber: 2, packages: 17, finished: true }
      ],
      cycleNumbersInYear: [1, 2, 3, 4, 5, 6],
      airedPackages: 20,
      upcomingCustomPackages: 1,
      showDays: days(["2027-01-08", "2027-01-13", "2027-01-15", "2027-01-20"]),
      secondSemesterStart: "2027-01-08",
      lastDay: "2027-06-03"
    });
    // 12 + 17 + cycle 2's 17 × 4 = 97 projected − 20 aired + 1 custom = 78 to air; 4 shows − 2 lost = 2 slots.
    expect(projection).toMatchObject({
      projectedPackages: 97,
      packagesLeftToAir: 78,
      slotsLeft: 2,
      overflow: 76,
      estimatePerCycle: 17,
      basisCycleNumber: 2
    });
  });

  it("never goes below zero, and is null with no packages yet", () => {
    const base = { cycleNumbersInYear: [1, 2], airedPackages: 0, upcomingCustomPackages: 0, secondSemesterStart: null, lastDay: "2027-06-03" };
    const many = days(Array.from({ length: 30 }, (_, index) => `2027-02-${String(index + 1).padStart(2, "0")}`));
    expect(projectOverflow({ ...base, cycles: [{ cycleNumber: 1, packages: 2, finished: true }], showDays: many })?.overflow).toBe(0);
    expect(projectOverflow({ ...base, cycles: [], showDays: many })).toBeNull();
  });
});
