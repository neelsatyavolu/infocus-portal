import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  semesterFinalGradeFor,
  semesterGradesCsv,
  semesterGradesExpiry,
  semesterGradesLocked,
  semesterGradesVisible,
  type SemesterGrades
} from "@/src/lib/semester-grades";

const mocks = vi.hoisted(() => ({
  config: { semesterGrades: null as unknown, semesterOneResetAt: null as string | null },
  updateProgramConfig: vi.fn(async (patch: Record<string, unknown>) => patch),
  buildGradeSummary: vi.fn(),
  users: [] as Array<{ id: string; name: string | null; nickname: string | null; email: string | null }>
}));

vi.mock("@/src/server/program-settings", () => ({
  getProgramConfig: vi.fn(async () => mocks.config),
  getCycleTerm: vi.fn(async () => (mocks.config.semesterOneResetAt ? 2 : 1)),
  updateProgramConfig: mocks.updateProgramConfig
}));
vi.mock("@/src/server/student-grade-summary", () => ({ buildGradeSummary: mocks.buildGradeSummary }));
vi.mock("@/src/server/class-policy", async () => {
  const { DEFAULT_CLASS_POLICY } = await vi.importActual<typeof import("@/src/lib/class-policy")>("@/src/lib/class-policy");
  return { getClassPolicy: vi.fn(async () => DEFAULT_CLASS_POLICY) };
});
vi.mock("@/src/lib/gradable-roster", () => ({
  loadNonGradableEmails: vi.fn(async () => new Set(["exec@example.edu"])),
  isExcludedFromGrading: (user: { email: string | null }, emails: Set<string>) => Boolean(user.email && emails.has(user.email))
}));
vi.mock("@/src/lib/prisma", () => ({
  prisma: {
    user: { findMany: vi.fn(async () => mocks.users) },
    packageCycle: { findMany: vi.fn(async () => [{ cycleNumber: 1, focus: "Sports" }]) }
  }
}));

import {
  assertGradesUnlocked,
  getSemesterGrades,
  purgeExpiredSemesterGrades,
  semesterGradesForReset,
  setSemesterGradesFinalized
} from "@/src/server/semester-grades";

const saved = (overrides: Partial<SemesterGrades> = {}): SemesterGrades => ({
  term: 1,
  savedAt: "2026-12-14T18:00:00.000Z",
  finalizedAt: "2026-12-14T18:00:00.000Z",
  resetAt: null,
  expiresAt: null,
  cycles: [{ cycleNumber: 1, focus: "Sports" }],
  students: [
    {
      userId: "abby",
      name: "Abby",
      email: "abby@example.edu",
      percentage: 93.4,
      letter: "A",
      finalCutPoints: [45],
      checkInPoints: 20,
      checkInPossible: 20,
      participationEarned: 30,
      participationPossible: 32,
      livestreamPoints: 40
    }
  ],
  ...overrides
});

describe("saved semester grades", () => {
  it("locks edits while finalized and not reset", () => {
    expect(semesterGradesLocked(saved())).toBe(true);
    expect(semesterGradesLocked(saved({ resetAt: "2026-12-15T00:00:00.000Z" }))).toBe(false);
    expect(semesterGradesLocked(null)).toBe(false);
  });

  it("keeps semester 1's through January 13 (Pacific)", () => {
    const resetAt = new Date("2026-12-15T00:00:00.000Z");
    const expiresAt = semesterGradesExpiry(1, resetAt).toISOString();
    expect(expiresAt).toBe("2027-01-14T08:00:00.000Z");
    const reset = saved({ resetAt: resetAt.toISOString(), expiresAt });
    expect(semesterGradesVisible(reset, new Date("2027-01-13T23:59:59-08:00"))).toBe(true);
    expect(semesterGradesVisible(reset, new Date("2027-01-14T00:00:00-08:00"))).toBe(false);
  });

  it("never keeps semester 1's for less than 14 days when the reset is late", () => {
    expect(semesterGradesExpiry(1, new Date("2027-01-05T00:00:00.000Z")).toISOString()).toBe("2027-01-19T00:00:00.000Z");
  });

  it("keeps semester 2's for 14 days after the reset", () => {
    expect(semesterGradesExpiry(2, new Date("2027-06-01T00:00:00.000Z")).toISOString()).toBe("2027-06-15T00:00:00.000Z");
  });

  it("gives a student only their own grade", () => {
    const now = new Date("2026-12-20T12:00:00-08:00");
    expect(semesterFinalGradeFor(saved(), "abby", now)).toMatchObject({ term: 1, percentage: 93.4, letter: "A" });
    expect(semesterFinalGradeFor(saved(), "otto", now)).toBeNull();
  });

  it("takes the grade off students' Home on January 1 (Pacific), while execs keep the saved grades", () => {
    const grades = saved({ savedAt: "2026-12-19T00:00:00.000Z", resetAt: "2026-12-20T00:00:00.000Z", expiresAt: "2027-01-03T00:00:00.000Z" });
    const newYear = new Date("2027-01-01T00:00:00-08:00");
    expect(semesterFinalGradeFor(grades, "abby", new Date("2026-12-31T23:59:59-08:00"))).not.toBeNull();
    expect(semesterFinalGradeFor(grades, "abby", newYear)).toBeNull();
    expect(semesterFinalGradeFor(saved({ savedAt: "2026-12-19T00:00:00.000Z" }), "abby", newYear)).toBeNull();
    expect(semesterGradesVisible(grades, newYear)).toBe(true);
  });

  it("writes a CSV with one column per saved cycle", () => {
    const csv = semesterGradesCsv(saved(), (n) => `Cycle ${n}`).split("\n");
    expect(csv[0]).toContain("Cycle 1 Final Cut");
    expect(csv[1]).toBe("Abby,abby@example.edu,93.4,A,45,20,20,30,32,40");
  });
});

describe("finalizing", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.config = { semesterGrades: null, semesterOneResetAt: null };
    mocks.users = [
      { id: "abby", name: "Abby", nickname: null, email: "abby@example.edu" },
      { id: "exec", name: "Exec", nickname: null, email: "exec@example.edu" }
    ];
    mocks.buildGradeSummary.mockResolvedValue({
      cycleNumbers: [1],
      finalCutPoints: [40],
      countedFinalCutPoints: [40],
      countedCheckInPoints: [20],
      countedCheckInPossible: [20],
      livestreamPoints: 40,
      participationEarned: 30,
      participationPossible: 30
    });
  });

  it("saves every graded student, counting the portfolio as full marks", async () => {
    const result = await setSemesterGradesFinalized(true, new Date("2026-12-14T18:00:00.000Z"));
    expect(mocks.buildGradeSummary).toHaveBeenCalledTimes(1);
    expect(result?.finalizedAt).toBe("2026-12-14T18:00:00.000Z");
    expect(result?.students).toHaveLength(1);
    expect(result?.students[0]).toMatchObject({ userId: "abby", checkInPoints: 20, letter: "A" });
    expect(result?.students[0]?.percentage).toBeGreaterThan(90);
  });

  it("blocks grade edits while finalized, and unlocks when turned off", async () => {
    mocks.config.semesterGrades = saved();
    await expect(assertGradesUnlocked()).rejects.toThrow(/finalized/);
    await setSemesterGradesFinalized(false);
    expect(mocks.updateProgramConfig).toHaveBeenCalledWith({ semesterGrades: null });
  });

  it("keeps the finalized grades through the reset, to January 13", async () => {
    mocks.config.semesterGrades = saved();
    const kept = await semesterGradesForReset(1, new Date("2026-12-15T00:00:00.000Z"));
    expect(mocks.buildGradeSummary).not.toHaveBeenCalled();
    expect(kept).toMatchObject({ finalizedAt: saved().finalizedAt, expiresAt: "2027-01-14T08:00:00.000Z" });
  });

  it("saves grades at the reset when nobody finalized them", async () => {
    const kept = await semesterGradesForReset(1, new Date("2026-12-15T00:00:00.000Z"));
    expect(mocks.buildGradeSummary).toHaveBeenCalled();
    expect(kept).toMatchObject({ finalizedAt: null, resetAt: "2026-12-15T00:00:00.000Z" });
  });

  it("refuses to change a reset semester's saved grades", async () => {
    mocks.config = { semesterGrades: saved({ term: 1, resetAt: "2026-12-15T00:00:00.000Z" }), semesterOneResetAt: null };
    await expect(setSemesterGradesFinalized(false)).rejects.toThrow(/reset/);
  });

  it("purges them after January 13, even when they were saved with the old 14-day date", async () => {
    mocks.config.semesterGrades = saved({ resetAt: "2026-12-15T00:00:00.000Z", expiresAt: "2026-12-29T00:00:00.000Z" });
    expect((await getSemesterGrades())?.expiresAt).toBe("2027-01-14T08:00:00.000Z");
    expect(await purgeExpiredSemesterGrades(new Date("2026-12-30T00:00:00.000Z"))).toBe(false);
    expect(await purgeExpiredSemesterGrades(new Date("2027-01-13T23:59:59-08:00"))).toBe(false);
    expect(mocks.updateProgramConfig).not.toHaveBeenCalled();
    expect(await purgeExpiredSemesterGrades(new Date("2027-01-14T00:00:01-08:00"))).toBe(true);
    expect(mocks.updateProgramConfig).toHaveBeenCalledWith({ semesterGrades: null });
  });
});
