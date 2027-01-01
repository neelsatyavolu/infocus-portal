import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const op = (count = 0) => vi.fn((args: unknown) => ({ args, count }));
  return {
    today: vi.fn(() => "2026-12-14"),
    config: vi.fn((): Record<string, unknown> => ({})),
    savedGrades: vi.fn(async (term: number) => ({ term, saved: true })),
    settingUpdate: op(),
    rowFindMany: vi.fn(),
    rowCount: vi.fn(),
    mediaCount: vi.fn(),
    gradeCount: vi.fn(),
    extensionCount: vi.fn(),
    noteCount: vi.fn(),
    transaction: vi.fn((ops: unknown[]) => Promise.resolve(ops)),
    mediaUpdateMany: op(12),
    stageMediaDeleteMany: op(),
    commentDeleteMany: op(),
    commentReadDeleteMany: op(),
    proofDeleteMany: op(),
    scoreDeleteMany: op(),
    voteDeleteMany: op(),
    noticeDeleteMany: op(),
    approvalDeleteMany: op(),
    chatDeleteMany: op(),
    rowUpdateMany: op(2),
    rowDeleteMany: op(5),
    extensionDeleteMany: op(3),
    gradeDeleteMany: op(40),
    noteDeleteMany: op(4),
    cycleUpdateMany: op(3),
    cycleCount: vi.fn(),
    settingUpdateMany: op(),
    projectFindMany: vi.fn(async () => [
      { id: "proj_c1", name: "Cycle 1" },
      { id: "proj_c3", name: "Cycle 3" },
      { id: "proj_c4", name: "Cycle 4" },
      { id: "proj_other", name: "Cycle 1 extras" }
    ]),
    livestreamCount: vi.fn(),
    livestreamDeleteMany: op(6),
    overrideDeleteMany: op(),
    participationCount: vi.fn(),
    participationDeleteMany: op(80),
    requestItemDeleteMany: op(),
    requestDeleteMany: op(),
    driveCleanup: vi.fn(async () => ({ recycled: 7, failed: [] as string[], shows: 2 })),
    countShows: vi.fn(async () => 3)
  };
});

vi.mock("@/src/lib/show-assignment", () => ({ todayDateKey: mocks.today }));
vi.mock("@/src/server/semester-grades", () => ({ semesterGradesForReset: mocks.savedGrades }));
vi.mock("@/src/server/semester-reset-drive", () => ({
  cleanUpSemesterDrive: mocks.driveCleanup,
  countSemesterShows: mocks.countShows
}));
vi.mock("@/src/server/class-policy", async () => {
  const { DEFAULT_CLASS_POLICY } = await import("@/src/lib/class-policy");
  return { getClassPolicy: vi.fn(async () => DEFAULT_CLASS_POLICY) };
});

vi.mock("@/src/lib/prisma", () => ({
  prisma: {
    $transaction: mocks.transaction,
    packageProgressRow: {
      findMany: mocks.rowFindMany,
      count: mocks.rowCount,
      updateMany: mocks.rowUpdateMany,
      deleteMany: mocks.rowDeleteMany
    },
    mediaItem: { count: mocks.mediaCount, updateMany: mocks.mediaUpdateMany },
    packageGrade: { count: mocks.gradeCount, deleteMany: mocks.gradeDeleteMany },
    packageExtensionRequest: { count: mocks.extensionCount, deleteMany: mocks.extensionDeleteMany },
    memberProducerNote: { count: mocks.noteCount, deleteMany: mocks.noteDeleteMany },
    packageStageMedia: { deleteMany: mocks.stageMediaDeleteMany },
    packageStageComment: { deleteMany: mocks.commentDeleteMany },
    packageStageCommentRead: { deleteMany: mocks.commentReadDeleteMany },
    packageProofOfContact: { deleteMany: mocks.proofDeleteMany },
    packageFinalCutScore: { deleteMany: mocks.scoreDeleteMany },
    packageOfCycleVote: { deleteMany: mocks.voteDeleteMany },
    packageReviewNotice: { deleteMany: mocks.noticeDeleteMany },
    packageApproval: { deleteMany: mocks.approvalDeleteMany },
    hubChat: { deleteMany: mocks.chatDeleteMany },
    packageCycle: { updateMany: mocks.cycleUpdateMany, count: mocks.cycleCount },
    project: { findMany: mocks.projectFindMany },
    livestreamEvent: { count: mocks.livestreamCount, deleteMany: mocks.livestreamDeleteMany },
    livestreamGradeOverride: { deleteMany: mocks.overrideDeleteMany },
    participationEntry: { count: mocks.participationCount, deleteMany: mocks.participationDeleteMany },
    participationGradeRequestItem: { deleteMany: mocks.requestItemDeleteMany },
    participationGradeRequest: { deleteMany: mocks.requestDeleteMany },
    programSetting: {
      updateMany: mocks.settingUpdateMany,
      update: mocks.settingUpdate,
      findUnique: vi.fn(async () => ({ config: mocks.config() }))
    }
  }
}));

import { previewSemesterReset, resetSemester, SemesterResetError } from "@/src/server/semester-reset";

const S1 = { gte: 1, lte: 3 };
const S2 = { gt: 3 };

describe("semester reset", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.today.mockReturnValue("2026-12-14");
    mocks.config.mockReturnValue({});
    mocks.rowFindMany.mockResolvedValue([
      { id: "kept_1", finalCutMediaItem: { versions: [{ nasPath: "Package Storage/Cycle 1/Airport Day/Final Cut/a.mp4" }] } },
      { id: "kept_2", finalCutMediaItem: null }
    ]);
  });

  it("refuses semester 1 until its last turn-in day has passed, before touching anything", async () => {
    mocks.today.mockReturnValue("2026-12-13");
    await expect(resetSemester({ term: 1, actorUserId: "admin" })).rejects.toBeInstanceOf(SemesterResetError);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("refuses semester 1 twice, and semester 2 before semester 1", async () => {
    mocks.config.mockReturnValue({ semesterOneResetAt: "2026-12-14T00:00:00.000Z" });
    await expect(resetSemester({ term: 1, actorUserId: "admin" })).rejects.toBeInstanceOf(SemesterResetError);
    mocks.config.mockReturnValue({});
    await expect(resetSemester({ term: 2, actorUserId: "admin" })).rejects.toBeInstanceOf(SemesterResetError);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("saves the semester's grades and turns on semester 2 in the same transaction", async () => {
    await resetSemester({ term: 1, actorUserId: "admin" });
    expect(mocks.savedGrades).toHaveBeenCalledWith(1, expect.any(Date));
    const { data } = mocks.settingUpdate.mock.calls[0][0] as { data: { config: Record<string, unknown> } };
    expect(data.config.semesterOneResetAt).toEqual(expect.any(String));
    expect(data.config.semesterGrades).toEqual({ term: 1, saved: true });
  });

  it("clears only S1's cycles at the start of S2", async () => {
    const summary = await resetSemester({ term: 1, actorUserId: "admin" });
    expect(mocks.rowDeleteMany).toHaveBeenCalledWith({ where: { cycleNumber: S1 } });
    expect(mocks.gradeDeleteMany).toHaveBeenCalledWith({ where: { cycleNumber: S1 } });
    expect(mocks.extensionDeleteMany).toHaveBeenCalledWith({ where: { cycleNumber: S1 } });
    expect(mocks.noteDeleteMany).toHaveBeenCalledWith({ where: { cycleNumber: S1 } });
    expect(summary).toEqual({
      term: 1,
      packagesKept: 2,
      packagesDeleted: 5,
      mediaRemoved: 12,
      grades: 40,
      extensionRequests: 3,
      producerNotes: 4,
      cycles: 3,
      livestreams: 6,
      participation: 80,
      shows: 2,
      driveRecycled: 7,
      driveFailed: []
    });
  });

  it("clears S2's cycles at a new school year and goes back to semester 1", async () => {
    mocks.config.mockReturnValue({ semesterOneResetAt: "2026-12-14T00:00:00.000Z" });
    mocks.today.mockReturnValue("2027-06-01");
    await resetSemester({ term: 2, actorUserId: "admin" });
    const { data } = mocks.settingUpdate.mock.calls[0][0] as { data: { config: Record<string, unknown> } };
    expect(data.config.semesterOneResetAt).toBeNull();
    expect(mocks.rowDeleteMany).toHaveBeenCalledWith({ where: { cycleNumber: S2 } });
    expect(mocks.cycleUpdateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { cycleNumber: S2 } }));
  });

  it("keeps only unaired Final Cuts, moved to cycle 0 before the semester's rows are deleted", async () => {
    await resetSemester({ term: 1, actorUserId: "admin" });
    expect(mocks.rowFindMany).toHaveBeenCalledWith({
      where: {
        cycleNumber: S1,
        finalCutMediaItemId: { not: null },
        notForAirAt: null,
        rejectedAt: null,
        OR: [{ queuedForAirAt: null }, { queuedForShowDate: null }, { queuedForShowDate: { gte: "2026-12-14" } }]
      },
      select: { id: true, finalCutMediaItem: { select: { versions: { select: { nasPath: true } } } } }
    });
    expect(mocks.rowUpdateMany).toHaveBeenCalledWith({
      where: { id: { in: ["kept_1", "kept_2"] } },
      data: expect.objectContaining({ cycleNumber: 0, initialCutMediaItemId: null, packageOfCycleAt: null })
    });
    const ops = mocks.transaction.mock.calls[0][0] as Array<{ args: unknown }>;
    const order = (fn: { mock: { results: Array<{ value: unknown }> } }) => ops.indexOf(fn.mock.results[0].value as never);
    expect(order(mocks.rowUpdateMany)).toBeLessThan(order(mocks.rowDeleteMany));
    // Media is flagged first, while rows still link it.
    expect(order(mocks.mediaUpdateMany)).toBe(0);
  });

  it("removes every upload of the semester except the kept Final Cuts and their folders", async () => {
    await resetSemester({ term: 1, actorUserId: "admin" });
    const { where, data } = mocks.mediaUpdateMany.mock.calls[0][0] as {
      where: Record<string, unknown>;
      data: Record<string, unknown>;
    };
    expect(where).toEqual({
      deletedAt: null,
      OR: [
        { cycleStageLinks: { some: { row: { cycleNumber: S1 } } } },
        { initialCutForRows: { some: { cycleNumber: S1 } } },
        { finalCutForRows: { some: { cycleNumber: S1 } } },
        { projectId: { in: ["proj_c1", "proj_c3"] } }
      ],
      NOT: {
        OR: [
          { finalCutForRows: { some: { id: { in: ["kept_1", "kept_2"] } } } },
          { versions: { some: { nasPath: { startsWith: "Package Storage/Cycle 1/Airport Day/Final Cut/" } } } }
        ]
      }
    });
    expect(data).toEqual({ deletedAt: expect.any(Date), deletedById: "admin" });
  });

  it("clears the semester's past livestreams, livestream scores and participation", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-17T12:00:00Z"));
    try {
      const summary = await resetSemester({ term: 1, actorUserId: "admin" });
      const { where } = mocks.livestreamDeleteMany.mock.calls[0][0] as { where: { startsAt: { gte: Date; lte: Date } } };
      // Upcoming livestreams stay: the window ends now, not at the end of the semester.
      expect(where.startsAt.lte.toISOString()).toBe("2026-12-17T12:00:00.000Z");
      expect(where.startsAt.gte.getUTCFullYear()).toBe(2026);
      expect(mocks.overrideDeleteMany).toHaveBeenCalledWith({ where: { semester: "2026-27 S1" } });
      const participation = mocks.participationDeleteMany.mock.calls[0][0] as { where: { date: { gte: Date; lte: Date } } };
      expect(participation.where.date.gte).toEqual(where.startsAt.gte);
      expect(mocks.requestItemDeleteMany).toHaveBeenCalledWith(participation);
      expect(mocks.requestDeleteMany).toHaveBeenCalledWith({ where: { items: { none: {} } } });
      expect(summary).toMatchObject({ livestreams: 6, participation: 80 });
    } finally {
      vi.useRealTimers();
    }
  });

  it("drops the kept packages' stage work but not their members or YouTube record", async () => {
    await resetSemester({ term: 1, actorUserId: "admin" });
    const kept = { rowId: { in: ["kept_1", "kept_2"] } };
    for (const fn of [
      mocks.stageMediaDeleteMany,
      mocks.commentDeleteMany,
      mocks.commentReadDeleteMany,
      mocks.proofDeleteMany,
      mocks.scoreDeleteMany,
      mocks.voteDeleteMany
    ]) {
      expect(fn).toHaveBeenCalledWith({ where: kept });
    }
    expect(mocks.approvalDeleteMany).toHaveBeenCalledWith({ where: { progressRowId: { in: ["kept_1", "kept_2"] } } });
    expect(mocks.chatDeleteMany).toHaveBeenCalledWith({ where: { packageRowId: { in: ["kept_1", "kept_2"] } } });
  });

  it("removes only the picked categories, and packages bring videos and extension requests", async () => {
    const summary = await resetSemester({ term: 1, actorUserId: "admin", categories: ["grades"] });
    expect(mocks.gradeDeleteMany).toHaveBeenCalledWith({ where: { cycleNumber: S1 } });
    for (const fn of [
      mocks.driveCleanup,
      mocks.rowDeleteMany,
      mocks.rowUpdateMany,
      mocks.mediaUpdateMany,
      mocks.extensionDeleteMany,
      mocks.noteDeleteMany,
      mocks.cycleUpdateMany,
      mocks.settingUpdateMany,
      mocks.livestreamDeleteMany,
      mocks.participationDeleteMany
    ]) {
      expect(fn).not.toHaveBeenCalled();
    }
    // Semester 2 still turns on and the final grades are still saved.
    const { data } = mocks.settingUpdate.mock.calls[0][0] as { data: { config: Record<string, unknown> } };
    expect(data.config.semesterOneResetAt).toEqual(expect.any(String));
    expect(summary).toMatchObject({ packagesKept: 0, packagesDeleted: 0, mediaRemoved: 0, grades: 40, producerNotes: 0 });

    vi.clearAllMocks();
    mocks.rowFindMany.mockResolvedValue([]);
    await resetSemester({ term: 1, actorUserId: "admin", categories: ["packages"] });
    expect(mocks.rowDeleteMany).toHaveBeenCalled();
    expect(mocks.mediaUpdateMany).toHaveBeenCalled();
    expect(mocks.extensionDeleteMany).toHaveBeenCalled();
    expect(mocks.gradeDeleteMany).not.toHaveBeenCalled();
    expect(mocks.cycleUpdateMany).not.toHaveBeenCalled();
  });

  it("sends the semester's cycle folders and shows to the Drive Recycle bin after the database", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-20T20:00:00Z"), toFake: ["Date"] });
    await resetSemester({ term: 1, actorUserId: "admin" });
    expect(mocks.driveCleanup).toHaveBeenCalledWith({
      cycleNumbers: [1, 3],
      keepDirs: new Set(["Package Storage/Cycle 1/Airport Day/Final Cut"]),
      shows: { start: expect.stringMatching(/^2026-/), end: expect.stringMatching(/^2026-12-/) }
    });
    expect(mocks.transaction.mock.invocationCallOrder[0]).toBeLessThan(mocks.driveCleanup.mock.invocationCallOrder[0]);

    // A Drive failure is reported, never thrown: the database reset already happened.
    mocks.driveCleanup.mockRejectedValueOnce(new Error("offline"));
    mocks.config.mockReturnValue({});
    const summary = await resetSemester({ term: 1, actorUserId: "admin" });
    expect(summary.driveFailed).toEqual(["InFocus Drive"]);
    vi.useRealTimers();
  });

  it("previews the counts and says when the semester can't be reset yet", async () => {
    mocks.rowCount.mockImplementation(({ where }: { where: Record<string, unknown> }) => ("OR" in where ? 2 : 9));
    mocks.mediaCount.mockResolvedValue(30);
    mocks.gradeCount.mockResolvedValue(20);
    mocks.extensionCount.mockResolvedValue(1);
    mocks.noteCount.mockResolvedValue(0);
    mocks.cycleCount.mockResolvedValue(3);
    mocks.livestreamCount.mockResolvedValue(4);
    mocks.participationCount.mockResolvedValue(55);
    const summary = await previewSemesterReset(2);
    expect(summary).toMatchObject({ packagesKept: 2, packagesDeleted: 7, mediaRemoved: 30, grades: 20, cycles: 3, livestreams: 4, participation: 55, shows: 3 });
    expect(summary.blockedReason).toMatch(/Reset semester 1 first/);
    mocks.config.mockReturnValue({ semesterOneResetAt: "2026-12-14T00:00:00.000Z" });
    expect((await previewSemesterReset(2)).blockedReason).toBeNull();
  });
});
