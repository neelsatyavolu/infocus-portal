import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ access: vi.fn(), get: vi.fn(), update: vi.fn() }));

vi.mock("@/src/lib/auth", () => ({ requireUserId: vi.fn().mockResolvedValue("user"), syncUserProfile: vi.fn().mockResolvedValue({ email: "abby@example.edu" }) }));
vi.mock("@/src/lib/platform-admin", () => ({
  getPlatformAccess: mocks.access,
  hasPlatformRole: (role: string | null) => ["ASSOCIATE_PRODUCER", "EXECUTIVE_PRODUCER", "ADVISER", "SUPER_ADMIN"].includes(role ?? "")
}));
vi.mock("@/src/server/program-settings", () => ({ getProgramConfig: mocks.get, updateProgramConfig: mocks.update }));

import { GET, PUT } from "@/app/api/show-roles/roles/route";

const put = (body: unknown) => PUT(new Request("https://portal.example.edu/api/show-roles/roles", { method: "PUT", body: JSON.stringify(body) }));

describe("show roles config route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.access.mockResolvedValue({ role: "ASSOCIATE_PRODUCER" });
    mocks.get.mockResolvedValue({ showRoles: { roles: ["Show Director"], backupCount: 2 } });
    mocks.update.mockImplementation(async (patch) => ({ showRoles: patch.showRoles }));
  });

  it("lets anyone who edits show roles read and save the list", async () => {
    expect(await (await GET()).json()).toEqual({ data: { showRoles: { roles: ["Show Director"], backupCount: 2 } } });
    const response = await put({ roles: [" Show Director ", "Floor Director"], backupCount: 1 });
    expect(response.status).toBe(200);
    expect(mocks.update).toHaveBeenCalledWith({ showRoles: { roles: ["Show Director", "Floor Director"], backupCount: 1 } });
  });

  it("refuses students", async () => {
    mocks.access.mockResolvedValue({ role: null });
    expect((await put({ roles: ["Camera"], backupCount: 0 })).status).toBe(403);
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it.each([
    [{ roles: [], backupCount: 0 }, "Keep at least one role."],
    [{ roles: ["Camera", "camera"], backupCount: 0 }, "Each role needs a different name."],
    [{ roles: ["Camera", "Backup #1"], backupCount: 0 }, "Backups are set by the backup count, not as a role."],
    [{ roles: ["Camera"], backupCount: 9 }, undefined]
  ])("rejects %j", async (body, message) => {
    const response = await put(body);
    expect(response.status).toBe(400);
    if (message) expect((await response.json()).error.message).toBe(message);
    expect(mocks.update).not.toHaveBeenCalled();
  });
});
