import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  queryRaw: vi.fn(),
  cycleFindMany: vi.fn(),
  cycleCreateMany: vi.fn(),
  rowGroupBy: vi.fn(),
  rowCreateMany: vi.fn(),
  getCycleNumbers: vi.fn()
}));

vi.mock("@/src/lib/prisma", () => ({
  prisma: {
    $queryRaw: mocks.queryRaw,
    packageCycle: { findMany: mocks.cycleFindMany, createMany: mocks.cycleCreateMany },
    packageProgressRow: { groupBy: mocks.rowGroupBy, createMany: mocks.rowCreateMany }
  }
}));
vi.mock("@/src/server/program-settings", async () => ({
  activeCycleNumbersOf: (await vi.importActual<typeof import("@/src/server/program-settings")>("@/src/server/program-settings"))
    .activeCycleNumbersOf,
  getCycleNumbers: mocks.getCycleNumbers
}));

import {
  cyclesIfComplete,
  ensurePackageProgressDefaults,
  missingCycleNumbers,
  type CycleCheckRow
} from "@/src/server/package-progress-data";

const cycle = (cycleNumber: number) => ({
  cycleNumber,
  focus: "",
  pitchingDate: null,
  proofOfContactDate: null,
  aRollBRollDate: null,
  initialCutDate: null,
  finalCutDate: null
});

describe("missingCycleNumbers", () => {
  it("keeps the wanted cycles that do not exist yet, in order", () => {
    expect(missingCycleNumbers([1, 2, 3, 4], new Set([2, 4]))).toEqual([1, 3]);
    expect(missingCycleNumbers([1, 2], new Set([1, 2]))).toEqual([]);
  });
});

const checkRow = (
  cycleNumber: number,
  cyclesPerSemester: number | null,
  hasRows = true,
  programConfig: unknown = {}
): CycleCheckRow => ({
  ...cycle(cycleNumber),
  cyclesPerSemester,
  programConfig,
  hasRows
});

// Semester 1 of the default 2026–27 school year: only semester 1's cycles are turned on.
const FALL = new Date("2026-10-01T12:00:00");
const SPRING = new Date("2027-03-01T12:00:00");

describe("cyclesIfComplete", () => {
  it("returns the cycles, without the check columns, when every configured cycle has rows", () => {
    expect(cyclesIfComplete([checkRow(1, 2), checkRow(2, 2)], FALL)).toEqual([cycle(1), cycle(2)]);
  });

  it("keeps cycles beyond the configured count (cycles per semester was lowered)", () => {
    expect(cyclesIfComplete([checkRow(1, 1), checkRow(2, 1, false)], FALL)).toEqual([cycle(1), cycle(2)]);
  });

  it("hides a cycle above the count that has no rows (semester 2 dates planned ahead)", () => {
    expect(cyclesIfComplete([checkRow(1, 1), checkRow(4, 1, false)], FALL)).toEqual([cycle(1)]);
  });

  it("is null when a configured cycle is missing or has no rows", () => {
    expect(cyclesIfComplete([checkRow(1, 3), checkRow(2, 3)], FALL)).toBeNull();
    expect(cyclesIfComplete([checkRow(1, 2), checkRow(2, 2, false)], FALL)).toBeNull();
  });

  it("turns semester 2's cycles on in spring, from the saved per-semester counts", () => {
    const config = { cycleCounts: { semester1: 3, semester2: 2 } };
    const rows = [1, 2, 3].map((n) => checkRow(n, 3, true, config));
    expect(cyclesIfComplete([...rows, checkRow(4, 3, false, config)], FALL)).toEqual([cycle(1), cycle(2), cycle(3)]);
    // Spring: cycle 4 is turned on but has no rows yet, so the caller seeds.
    expect(cyclesIfComplete([...rows, checkRow(4, 3, false, config)], SPRING)).toBeNull();
    expect(
      cyclesIfComplete([...rows, checkRow(4, 3, true, config), checkRow(5, 3, true, config)], SPRING)
    ).toEqual([1, 2, 3, 4, 5].map(cycle));
  });

  it("is null with no cycles or no settings row", () => {
    expect(cyclesIfComplete([], FALL)).toBeNull();
    expect(cyclesIfComplete([checkRow(1, null)], FALL)).toBeNull();
  });
});

describe("ensurePackageProgressDefaults", () => {
  // The read path checks the cycles turned on today; pin today to semester 1.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(FALL);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    // Default: the one-query check finds something missing, so the full path runs.
    mocks.queryRaw.mockResolvedValue([]);
  });

  it("returns the checked cycles from one query when everything exists", async () => {
    mocks.queryRaw.mockResolvedValue([checkRow(1, 2), checkRow(2, 2)]);

    const cycles = await ensurePackageProgressDefaults();

    expect(cycles).toEqual([cycle(1), cycle(2)]);
    expect(mocks.queryRaw).toHaveBeenCalledTimes(1);
    expect(mocks.getCycleNumbers).not.toHaveBeenCalled();
    expect(mocks.cycleFindMany).not.toHaveBeenCalled();
    expect(mocks.rowGroupBy).not.toHaveBeenCalled();
    expect(mocks.cycleCreateMany).not.toHaveBeenCalled();
    expect(mocks.rowCreateMany).not.toHaveBeenCalled();
  });

  it("seeds when cycles per semester went up past the existing cycles", async () => {
    mocks.queryRaw.mockResolvedValue([checkRow(1, 3), checkRow(2, 3)]);
    mocks.getCycleNumbers.mockResolvedValue([1, 2, 3]);
    mocks.cycleFindMany
      .mockResolvedValueOnce([cycle(1), cycle(2)])
      .mockResolvedValueOnce([cycle(1), cycle(2), cycle(3)]);
    mocks.rowGroupBy.mockResolvedValue([{ cycleNumber: 1 }, { cycleNumber: 2 }]);

    const cycles = await ensurePackageProgressDefaults();

    expect(mocks.cycleCreateMany).toHaveBeenCalledWith({ data: [{ cycleNumber: 3, focus: "" }] });
    expect(mocks.rowCreateMany).toHaveBeenCalledTimes(1);
    expect(cycles.map((entry) => entry.cycleNumber)).toEqual([1, 2, 3]);
  });

  it("falls back to the full check and only reads when every cycle and its rows already exist", async () => {
    mocks.getCycleNumbers.mockResolvedValue([1, 2]);
    mocks.cycleFindMany.mockResolvedValue([cycle(1), cycle(2)]);
    mocks.rowGroupBy.mockResolvedValue([{ cycleNumber: 1 }, { cycleNumber: 2 }]);

    const cycles = await ensurePackageProgressDefaults();

    expect(cycles.map((entry) => entry.cycleNumber)).toEqual([1, 2]);
    expect(mocks.rowGroupBy).toHaveBeenCalledWith({ by: ["cycleNumber"] });
    expect(mocks.cycleFindMany).toHaveBeenCalledTimes(1);
    expect(mocks.cycleCreateMany).not.toHaveBeenCalled();
    expect(mocks.rowCreateMany).not.toHaveBeenCalled();
  });

  it("creates missing cycles and rows, then returns the reloaded cycles", async () => {
    mocks.getCycleNumbers.mockResolvedValue([1, 2, 3]);
    mocks.cycleFindMany
      .mockResolvedValueOnce([cycle(1)])
      .mockResolvedValueOnce([cycle(1), cycle(2), cycle(3)]);
    mocks.rowGroupBy.mockResolvedValue([{ cycleNumber: 1 }, { cycleNumber: 2 }]);

    const cycles = await ensurePackageProgressDefaults();

    expect(mocks.cycleCreateMany).toHaveBeenCalledWith({
      data: [
        { cycleNumber: 2, focus: "" },
        { cycleNumber: 3, focus: "" }
      ]
    });
    const rowData = mocks.rowCreateMany.mock.calls[0][0].data as Array<{ cycleNumber: number }>;
    expect(rowData).toHaveLength(10);
    expect(rowData.every((row) => row.cycleNumber === 3)).toBe(true);
    expect(cycles.map((entry) => entry.cycleNumber)).toEqual([1, 2, 3]);
  });
});
