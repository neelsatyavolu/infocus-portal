import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ create: vi.fn(), users: vi.fn(), admin: { email: "admin@example.edu" as string | null } }));

vi.mock("@/src/lib/prisma", () => ({ prisma: { showEditJob: { create: mocks.create }, user: { findMany: mocks.users } } }));
vi.mock("@/src/lib/platform-admin", () => ({
  get PLATFORM_SUPER_ADMIN_EMAIL() {
    return mocks.admin.email;
  }
}));

import { createTestShowEdit, parseTestShowEditArgs } from "@/src/server/show-editor-test-jobs";

const SRC = "Shows/InFocus Show 10-21-2026.mov";

describe("test show edits", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.admin.email = "admin@example.edu";
    mocks.users.mockResolvedValue([{ id: "admin-id" }]);
    mocks.create.mockImplementation(async ({ data }) => ({ id: "t1", status: "QUEUED", ...data }));
  });

  it("reads the date, sources with roles in order, note, re-composite and --write", () => {
    expect(parseTestShowEditArgs([
      "--date", "2026-10-21", "--source", `${SRC}:auto`, "--source", "Shows/10-21/InFocus Show 10-21-2026 Left.mov:L",
      "--note", "  Check the lower thirds  ", "--recomposite", "--write"
    ])).toEqual({
      write: true,
      input: {
        showDate: "2026-10-21",
        sources: [{ path: SRC, role: "auto" }, { path: "Shows/10-21/InFocus Show 10-21-2026 Left.mov", role: "L" }],
        note: "Check the lower thirds",
        recomposite: true
      }
    });
    expect(parseTestShowEditArgs(["--date", "2026-10-21", "--source", `${SRC}:program`])).toEqual({
      write: false, input: { showDate: "2026-10-21", sources: [{ path: SRC, role: "program" }], note: null, recomposite: false }
    });
  });

  it.each([
    [[], "--date"],
    [["--date", "2026-10-21"], "--source"],
    [["--date", "10/21/2026", "--source", `${SRC}:auto`], "--date"],
    [["--date", "2026-02-30", "--source", `${SRC}:auto`], "--date"],
    [["--date", "2026-10-21", "--date", "2026-10-22", "--source", `${SRC}:auto`], "--date"],
    [["--date", "--source", `${SRC}:auto`], "--date"],
    [["--date", "2026-10-21", "--source", SRC], "role"],
    [["--date", "2026-10-21", "--source", `${SRC}:Left`], "role"],
    [["--date", "2026-10-21", "--source", "Other/InFocus.mov:auto"], "Shows/"],
    [["--date", "2026-10-21", "--source", "Shows/../secret.mov:auto"], "Shows/"],
    [["--date", "2026-10-21", "--source", "Shows/:auto"], "Shows/"],
    [["--date", "2026-10-21", "--source", `${SRC}:auto`, "--source", `${SRC}:L`], "once"],
    [["--date", "2026-10-21", "--source", `${SRC}:ignore`], "Ignore"],
    [["--date", "2026-10-21", "--source", `${SRC}:auto`, "--note", "   "], "--note"],
    [["--date", "2026-10-21", "--source", `${SRC}:auto`, "--note", "x".repeat(501)], "--note"],
    [["--date", "2026-10-21", "--source", `${SRC}:auto`, "--note", "a", "--note", "b"], "--note"],
    [["--date", "2026-10-21", "--source", `${SRC}:auto`, "--publish"], "--publish"],
    [["--date", "2026-10-21", "--source", `${SRC}:auto`, "stray"], "stray"]
  ])("refuses malformed arguments %j", (argv, mentions) => {
    expect(() => parseTestShowEditArgs(argv)).toThrow(mentions);
  });

  it("creates a queued test job as the super admin, never attached to anyone else", async () => {
    const view = await createTestShowEdit({ showDate: "2026-10-21", sources: [{ path: SRC, role: "auto" }], note: "Hi", recomposite: true });
    expect(mocks.users).toHaveBeenCalledWith({ where: { email: { equals: "admin@example.edu", mode: "insensitive" } }, select: { id: true } });
    expect(mocks.create).toHaveBeenCalledWith({ data: {
      showDate: "2026-10-21", sourcePaths: [{ path: SRC, role: "auto" }], note: "Hi", recomposite: true, createdById: "admin-id", isTest: true
    } });
    expect(view).toMatchObject({ id: "t1", isTest: true, status: "QUEUED" });
  });

  it("refuses without a super admin account", async () => {
    const input = { showDate: "2026-10-21", sources: [{ path: SRC, role: "auto" as const }], note: null, recomposite: false };
    mocks.admin.email = null;
    await expect(createTestShowEdit(input)).rejects.toThrow("PLATFORM_SUPER_ADMIN_EMAIL");
    mocks.admin.email = "admin@example.edu";
    mocks.users.mockResolvedValue([]);
    await expect(createTestShowEdit(input)).rejects.toThrow("admin@example.edu");
    expect(mocks.create).not.toHaveBeenCalled();
  });
});
