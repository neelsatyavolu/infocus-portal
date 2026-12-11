import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ packageApproval: { findMany: vi.fn(), updateMany: vi.fn() } }));
const settings = vi.hoisted(() => ({ updateProgramConfig: vi.fn(), getProgramConfig: vi.fn() }));
const notify = vi.hoisted(() => ({ notifyPackageReview: vi.fn() }));
const deferred = vi.hoisted(() => [] as Array<() => Promise<unknown>>);
vi.mock("@/src/lib/prisma", () => ({ prisma: db }));
vi.mock("@/src/server/program-settings", () => settings);
vi.mock("@/src/server/package-review-notify", () => notify);
vi.mock("@/src/lib/after-response", () => ({
  afterResponse: (_label: string, task: () => Promise<unknown>) => {
    deferred.push(task);
  }
}));

import { applyInitialCutUpload } from "@/src/lib/package-cut-transitions";
import { skipAdviserStage } from "@/src/lib/package-approval";
import { setSkipAdviserReview } from "@/src/server/skip-adviser-review";

beforeEach(() => {
  vi.resetAllMocks();
  deferred.length = 0;
});

describe("skipAdviserStage", () => {
  it("sends Stage 2 to Stage 3 only while the switch is on", () => {
    expect(skipAdviserStage("ADVISER_REVIEW", true)).toBe("EXECUTIVE_REVIEW");
    expect(skipAdviserStage("ADVISER_REVIEW", false)).toBe("ADVISER_REVIEW");
    expect(skipAdviserStage("ASSOCIATE_REVIEW", true)).toBe("ASSOCIATE_REVIEW");
  });
});

describe("applyInitialCutUpload with Skip Stage 2", () => {
  it("sends a revised cut past the adviser to the executives", () => {
    const event = { currentStage: "ASSOCIATE_REVIEW" as const, awaitingRevisedInitialCut: true, nextVersionNumber: 2 };
    expect(applyInitialCutUpload({ ...event, skipAdviserReview: true })).toEqual({
      ok: true, nextStage: "EXECUTIVE_REVIEW", clearAwaiting: true, email: "execs"
    });
    expect(applyInitialCutUpload(event)).toMatchObject({ nextStage: "ADVISER_REVIEW", email: "adviser" });
  });
});

describe("setSkipAdviserReview", () => {
  it("turning it on moves packages waiting on the adviser to Stage 3 and tells the execs", async () => {
    settings.updateProgramConfig.mockResolvedValue({ skipAdviserReview: true });
    db.packageApproval.findMany.mockResolvedValue([{ id: "a1", progressRowId: "r1" }, { id: "a2", progressRowId: "r2" }]);
    db.packageApproval.updateMany.mockResolvedValue({ count: 2 });
    await expect(setSkipAdviserReview(true)).resolves.toEqual({ skipAdviserReview: true, moved: 2 });
    expect(db.packageApproval.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["a1", "a2"] }, stage: "ADVISER_REVIEW" }, data: { stage: "EXECUTIVE_REVIEW" }
    });
    for (const task of deferred.splice(0)) await task();
    expect(notify.notifyPackageReview).toHaveBeenCalledWith({ progressRowId: "r1", kind: "execs" });
    expect(notify.notifyPackageReview).toHaveBeenCalledWith({ progressRowId: "r2", kind: "execs" });
  });
  it("turning it off moves nothing", async () => {
    settings.updateProgramConfig.mockResolvedValue({ skipAdviserReview: false });
    await expect(setSkipAdviserReview(false)).resolves.toEqual({ skipAdviserReview: false, moved: 0 });
    expect(db.packageApproval.findMany).not.toHaveBeenCalled();
  });
});
