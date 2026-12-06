import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireUserId: vi.fn(), syncUserProfile: vi.fn(), getPlatformAccess: vi.fn(), updateProgramConfig: vi.fn()
}));
vi.mock("@/src/lib/auth", () => ({ requireUserId: mocks.requireUserId, syncUserProfile: mocks.syncUserProfile }));
vi.mock("@/src/lib/platform-admin", async (original) => ({
  ...await original<typeof import("@/src/lib/platform-admin")>(), getPlatformAccess: mocks.getPlatformAccess
}));
vi.mock("@/src/server/program-settings", () => ({ updateProgramConfig: mocks.updateProgramConfig }));
import { PUT } from "@/app/api/ideas/pause/route";

const send = (paused: unknown) => PUT(new Request("https://infocus.test/api/ideas/pause", {
  method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ paused })
}));

describe("pausing the story-ideas lookup", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireUserId.mockResolvedValue("user");
    mocks.syncUserProfile.mockResolvedValue({ id: "user", email: "user@example.edu" });
    mocks.getPlatformAccess.mockResolvedValue({ role: "EXECUTIVE_PRODUCER" });
    mocks.updateProgramConfig.mockImplementation((patch: { ideasPaused: boolean }) => Promise.resolve(patch));
  });

  it("lets an exec pause and resume it", async () => {
    const response = await send(true);
    expect(response.status).toBe(200);
    expect(mocks.updateProgramConfig).toHaveBeenCalledWith({ ideasPaused: true });
    expect((await response.json()).data).toEqual({ paused: true });
    expect((await send(false)).status).toBe(200);
    expect(mocks.updateProgramConfig).toHaveBeenLastCalledWith({ ideasPaused: false });
  });

  it("refuses associate producers", async () => {
    mocks.getPlatformAccess.mockResolvedValue({ role: "ASSOCIATE_PRODUCER" });
    expect((await send(true)).status).toBe(403);
    expect(mocks.updateProgramConfig).not.toHaveBeenCalled();
  });
});
