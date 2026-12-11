import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireUserId: vi.fn(),
  syncUserProfile: vi.fn(),
  getPlatformAccess: vi.fn(),
  findMany: vi.fn(),
  count: vi.fn(),
  create: vi.fn(),
  updateMany: vi.fn(),
  deleteMany: vi.fn()
}));

vi.mock("@/src/lib/auth", () => ({ requireUserId: mocks.requireUserId, syncUserProfile: mocks.syncUserProfile }));
vi.mock("@/src/lib/platform-admin", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/src/lib/platform-admin")>()),
  getPlatformAccess: mocks.getPlatformAccess
}));
vi.mock("@/src/lib/prisma", () => ({
  prisma: {
    gradingRubric: {
      findMany: mocks.findMany,
      count: mocks.count,
      create: mocks.create,
      updateMany: mocks.updateMany,
      deleteMany: mocks.deleteMany
    }
  }
}));

import { GET, POST } from "@/app/api/grading-rubrics/route";
import { DELETE, PUT } from "@/app/api/grading-rubrics/[id]/route";

const criteria = [{ id: "a", label: "Story", description: "", maxPoints: 25 }];
const json = (body: unknown) => new Request("http://test", { method: "POST", body: JSON.stringify(body) });
const params = (id: string) => ({ params: Promise.resolve({ id }) });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireUserId.mockResolvedValue("exec-1");
  mocks.syncUserProfile.mockResolvedValue({ email: "exec@example.edu" });
  mocks.getPlatformAccess.mockResolvedValue({ role: "EXECUTIVE_PRODUCER" });
});

describe("grading rubric routes", () => {
  it("forbids anyone who isn't an executive producer", async () => {
    mocks.getPlatformAccess.mockResolvedValue({ role: "ASSOCIATE_PRODUCER" });
    expect((await GET()).status).toBe(403);
    expect((await POST(json({ name: "X", criteria }))).status).toBe(403);
  });

  it("lists only the viewer's rubrics and skips malformed ones", async () => {
    mocks.findMany.mockResolvedValue([
      { id: "r1", name: "Mine", criteria },
      { id: "r2", name: "Broken", criteria: "nope" }
    ]);
    const response = await GET();
    const body = await response.json();
    expect(mocks.findMany.mock.calls[0][0].where).toEqual({ ownerUserId: "exec-1" });
    expect(body.data.rubrics).toEqual([{ id: "r1", name: "Mine", criteria, preset: false }]);
  });

  it("creates a valid rubric for the viewer and rejects an invalid one", async () => {
    mocks.count.mockResolvedValue(0);
    mocks.create.mockResolvedValue({ id: "r3", name: "New", criteria });
    expect((await POST(json({ name: "New", criteria }))).status).toBe(201);
    expect(mocks.create.mock.calls[0][0].data.ownerUserId).toBe("exec-1");
    expect((await POST(json({ name: "", criteria }))).status).toBe(400);
  });

  it("stops at the rubric limit", async () => {
    mocks.count.mockResolvedValue(20);
    expect((await POST(json({ name: "New", criteria }))).status).toBeGreaterThanOrEqual(400);
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("only edits and deletes the viewer's own rubric", async () => {
    mocks.updateMany.mockResolvedValue({ count: 0 });
    mocks.deleteMany.mockResolvedValue({ count: 0 });
    expect((await PUT(json({ name: "X", criteria }), params("someone-else"))).status).toBe(404);
    expect((await DELETE(new Request("http://test"), params("someone-else"))).status).toBe(404);
    expect(mocks.updateMany.mock.calls[0][0].where).toEqual({ id: "someone-else", ownerUserId: "exec-1" });
  });
});
