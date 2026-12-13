import { describe, expect, it } from "vitest";
import {
  activeCycleNumbers,
  cycleCountsFromLegacy,
  plannedCycleNumbers
} from "@/src/lib/cycle-counts";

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

  it("turns on semester 1's cycles until it is reset, then only semester 2's", () => {
    const counts = { semester1: 3, semester2: 2 };
    expect(activeCycleNumbers(counts, false)).toEqual([1, 2, 3]);
    expect(activeCycleNumbers(counts, true)).toEqual([4, 5]);
  });
});
