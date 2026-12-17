import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireUserId: vi.fn(),
  syncUserProfile: vi.fn(),
  getPlatformAccess: vi.fn(),
  syncNasRoleFolders: vi.fn(),
  sendInvite: vi.fn(),
  userFindFirst: vi.fn(),
  roleFindUnique: vi.fn(),
  roleUpsert: vi.fn(),
  allowlistFindUnique: vi.fn()
}));

vi.mock("@/src/lib/auth", () => ({ requireUserId: mocks.requireUserId, syncUserProfile: mocks.syncUserProfile }));
vi.mock("@/src/lib/platform-admin", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/src/lib/platform-admin")>();
  return { ...actual, getPlatformAccess: mocks.getPlatformAccess };
});
vi.mock("@/src/lib/drive-user-sync", () => ({ syncNasRoleFolders: mocks.syncNasRoleFolders }));
vi.mock("@/src/lib/email", () => ({ sendAccountInviteEmail: mocks.sendInvite }));
vi.mock("@/src/lib/prisma", () => ({
  prisma: {
    user: { findFirst: mocks.userFindFirst },
    platformRoleAssignment: { findUnique: mocks.roleFindUnique, upsert: mocks.roleUpsert },
    allowedSignupEmail: { findUnique: mocks.allowlistFindUnique }
  }
}));

import { POST } from "@/app/api/platform/roles/route";

function post(email: string) {
  return POST(
    new Request("https://portal.example.edu/api/platform/roles", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-for": `10.0.0.${Math.floor(Math.random() * 250)}` },
      body: JSON.stringify({ email, role: "ASSOCIATE_PRODUCER" })
    })
  );
}

describe("assigning a role invites someone new to the Portal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireUserId.mockResolvedValue("user-admin");
    mocks.syncUserProfile.mockResolvedValue({ id: "user-admin", email: "superadmin@example.edu", name: "Sage" });
    mocks.getPlatformAccess.mockResolvedValue({ canManagePlatformRoles: true });
    mocks.roleUpsert.mockResolvedValue({ email: "abby@example.edu", role: "ASSOCIATE_PRODUCER" });
    mocks.sendInvite.mockResolvedValue({ sent: 1 });
    mocks.userFindFirst.mockResolvedValue(null);
    mocks.roleFindUnique.mockResolvedValue(null);
    mocks.allowlistFindUnique.mockResolvedValue(null);
  });

  it("emails an invite when the email has no account, role or allowlist entry", async () => {
    const response = await post("abby@example.edu");
    expect(response.status).toBe(201);
    expect(mocks.sendInvite).toHaveBeenCalledWith(
      expect.objectContaining({ recipients: ["abby@example.edu"], signInUrl: expect.stringMatching(/\/sign-in$/) })
    );
    expect((await response.json()).data.emailed).toBe(1);
  });

  it("doesn't email someone who already has access", async () => {
    mocks.userFindFirst.mockResolvedValue({ id: "user-abby" });
    await post("abby@example.edu");
    mocks.userFindFirst.mockResolvedValue(null);
    mocks.roleFindUnique.mockResolvedValue({ email: "abby@example.edu" });
    await post("abby@example.edu");
    mocks.roleFindUnique.mockResolvedValue(null);
    mocks.allowlistFindUnique.mockResolvedValue({ email: "abby@example.edu" });
    await post("abby@example.edu");
    expect(mocks.sendInvite).not.toHaveBeenCalled();
    expect(mocks.roleUpsert).toHaveBeenCalledTimes(3);
  });
});
