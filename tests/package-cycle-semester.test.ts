import { describe, expect, it } from "vitest";
import {
  cycleNumberInSemester,
  cycleNumberInTerm,
  cycleSemesterTerm,
  parseSemesterTerm,
  semesterCycleNumberFilter
} from "@/src/lib/package-grades";

describe("cycle semester mapping", () => {
  it("puts cycles 1–3 in semester 1 and cycle 4+ in semester 2", () => {
    expect(cycleSemesterTerm(1)).toBe(1);
    expect(cycleSemesterTerm(2)).toBe(1);
    expect(cycleSemesterTerm(3)).toBe(1);
    expect(cycleSemesterTerm(4)).toBe(2);
    expect(cycleSemesterTerm(5)).toBe(2);
  });

  it("reads the term from a semester label", () => {
    expect(parseSemesterTerm("2026-27 S1")).toBe(1);
    expect(parseSemesterTerm("26-27 S2")).toBe(2);
    expect(parseSemesterTerm("Semester")).toBeNull();
  });

  it("numbers each semester's cycles from 1", () => {
    expect([1, 2, 3].map(cycleNumberInSemester)).toEqual([1, 2, 3]);
    expect([4, 5, 6].map(cycleNumberInSemester)).toEqual([1, 2, 3]);
  });

  it("filters stored cycles to one semester", () => {
    expect(semesterCycleNumberFilter(1)).toEqual({ gte: 1, lte: 3 });
    expect(semesterCycleNumberFilter(2)).toEqual({ gt: 3 });
  });

  it("opens a requested cycle only inside the current semester", () => {
    expect(cycleNumberInTerm("2", 1)).toBe(2);
    expect(cycleNumberInTerm(null, 1)).toBe(1);
    expect(cycleNumberInTerm("5", 1)).toBe(1);
    expect(cycleNumberInTerm("5", 2)).toBe(5);
    expect(cycleNumberInTerm("2", 2)).toBe(4);
    expect(cycleNumberInTerm(null, 2)).toBe(4);
    expect(cycleNumberInTerm("abc", 2)).toBe(4);
  });
});
