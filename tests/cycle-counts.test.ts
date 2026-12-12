import { describe, expect, it } from "vitest";
import {
  activeCycleNumbers,
  cycleCountsFromLegacy,
  plannedCycleNumbers,
  semesterTwoStarted
} from "@/src/lib/cycle-counts";

const year = {
  firstDay: "2026-08-13",
  lastDay: "2027-06-03",
  secondSemesterFirstShowDate: "2027-01-08",
  firstSemesterLastWorkDay: "2026-12-13"
};

describe("cycle counts", () => {
  it("numbers semester 2 from 4, whatever semester 1 has", () => {
    expect(plannedCycleNumbers({ semester1: 3, semester2: 3 })).toEqual([1, 2, 3, 4, 5, 6]);
    expect(plannedCycleNumbers({ semester1: 2, semester2: 3 })).toEqual([1, 2, 4, 5, 6]);
    expect(plannedCycleNumbers({ semester1: 3, semester2: 1 })).toEqual([1, 2, 3, 4]);
  });

  it("reads the old single number as per semester up to 3, and 4–6 as semester 1 full plus the rest", () => {
    expect(cycleCountsFromLegacy(3)).toEqual({ semester1: 3, semester2: 3 });
    expect(cycleCountsFromLegacy(2)).toEqual({ semester1: 2, semester2: 2 });
    expect(cycleCountsFromLegacy(5)).toEqual({ semester1: 3, semester2: 2 });
    expect(cycleCountsFromLegacy(8)).toEqual({ semester1: 3, semester2: 3 });
  });

  it("starts semester 2 the day after semester 1's last turn-in day", () => {
    expect(semesterTwoStarted([year], "2026-12-13")).toBe(false);
    expect(semesterTwoStarted([year], "2026-12-14")).toBe(true);
    expect(semesterTwoStarted([year], "2027-06-03")).toBe(true);
  });

  it("falls back to semester 2's first show, and is off outside a school year", () => {
    const noCutoff = { ...year, firstSemesterLastWorkDay: null };
    expect(semesterTwoStarted([noCutoff], "2027-01-07")).toBe(false);
    expect(semesterTwoStarted([noCutoff], "2027-01-08")).toBe(true);
    expect(semesterTwoStarted([year], "2027-07-01")).toBe(false);
  });

  it("turns on semester 2's cycles only once it has started", () => {
    const counts = { semester1: 3, semester2: 2 };
    expect(activeCycleNumbers(counts, false)).toEqual([1, 2, 3]);
    expect(activeCycleNumbers(counts, true)).toEqual([1, 2, 3, 4, 5]);
  });
});
