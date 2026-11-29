import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  role: vi.fn(),
  latest: vi.fn(),
  start: vi.fn(),
  send: vi.fn()
}));

vi.mock("@/src/lib/auth", () => ({ requireUserId: vi.fn(async () => "user-1"), syncUserProfile: vi.fn(async () => ({ email: "ep@example.edu" })) }));
vi.mock("@/src/lib/platform-admin", async () => {
  const roles = await import("@/src/lib/platform-roles");
  return { hasPlatformRole: roles.hasPlatformRole, getPlatformAccess: vi.fn(async () => ({ role: mocks.role() })) };
});
vi.mock("@/src/lib/inngest", () => ({ inngest: { send: mocks.send } }));
vi.mock("@/src/server/coverage-lean", () => ({
  LEAN_CHECK_EVENT: "coverage/lean.requested",
  latestLeanRun: mocks.latest,
  startLeanRun: mocks.start
}));

import { GET, POST } from "@/app/api/coverage/lean/route";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.role.mockReturnValue("EXECUTIVE_PRODUCER");
  mocks.latest.mockResolvedValue({ id: "run-1", status: "running" });
  mocks.start.mockImplementation(async (_userId: string, send: (runId: string) => Promise<void>) => {
    await send("run-1");
    return { runId: "run-1", started: true };
  });
});

describe("/api/coverage/lean", () => {
  it("is for executive producers, the adviser and super admin only", async () => {
    for (const role of ["ASSOCIATE_PRODUCER", null]) {
      mocks.role.mockReturnValue(role);
      expect((await GET()).status).toBe(403);
      expect((await POST()).status).toBe(403);
    }
    expect(mocks.start).not.toHaveBeenCalled();
    for (const role of ["ADVISER", "SUPER_ADMIN"]) {
      mocks.role.mockReturnValue(role);
      expect((await GET()).status).toBe(200);
    }
  });

  it("starts a check through Inngest and returns the run", async () => {
    const response = await POST();
    expect(response.status).toBe(200);
    expect(mocks.start).toHaveBeenCalledWith("user-1", expect.any(Function));
    expect(mocks.send).toHaveBeenCalledWith({ name: "coverage/lean.requested", data: { runId: "run-1" } });
    expect((await response.json()).data).toMatchObject({ runId: "run-1", started: true, run: { id: "run-1" } });
  });
});
