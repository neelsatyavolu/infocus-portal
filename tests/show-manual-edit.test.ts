import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  access: vi.fn(), managers: vi.fn(), managerEmail: vi.fn(),
  upsert: vi.fn(), deleteMany: vi.fn(), findUnique: vi.fn(), user: vi.fn()
}));

vi.mock("@/src/lib/platform-admin", () => ({
  getPlatformAccess: mocks.access,
  normalizeEmail: (email?: string | null) => (email ?? "").trim().toLowerCase()
}));
vi.mock("@/src/server/show-manager", () => ({ resolveShowManagers: mocks.managers, findShowManagerEmail: mocks.managerEmail }));
vi.mock("@/src/lib/prisma", () => ({ prisma: {
  showManualEdit: { upsert: mocks.upsert, deleteMany: mocks.deleteMany, findUnique: mocks.findUnique },
  user: { findUnique: mocks.user }
} }));

import { canSetManualEdit, manualEditView, setManualEdit } from "@/src/server/show-manual-edit";

const DATE = "2026-12-11";

describe("editing a show by hand", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.access.mockResolvedValue({ role: "ASSOCIATE_PRODUCER" });
    mocks.managers.mockResolvedValue({ pool: [], managers: { [DATE]: { name: "Sage" } } });
    mocks.managerEmail.mockResolvedValue("sage@example.edu");
  });

  it("only that date's show manager, a super admin or the adviser can set it", async () => {
    expect(await canSetManualEdit("Sage@example.edu", DATE)).toBe(true);
    expect(await canSetManualEdit("otto@example.edu", DATE)).toBe(false);
    mocks.access.mockResolvedValue({ role: "ADVISER" });
    expect(await canSetManualEdit("adviser@example.edu", DATE)).toBe(true);
    mocks.access.mockResolvedValue({ role: "EXECUTIVE_PRODUCER" });
    expect(await canSetManualEdit("abby@example.edu", DATE)).toBe(false);
  });

  it("nobody but an admin can set it on a date with no show manager", async () => {
    mocks.managers.mockResolvedValue({ pool: [], managers: {} });
    expect(await canSetManualEdit("sage@example.edu", DATE)).toBe(false);
  });

  it("turns on and off, and refuses anyone else", async () => {
    await setManualEdit({ userId: "u1", email: "sage@example.edu", showDate: DATE, on: true });
    expect(mocks.upsert).toHaveBeenCalledWith({ where: { showDate: DATE }, update: {}, create: { showDate: DATE, setById: "u1" } });
    await setManualEdit({ userId: "u1", email: "sage@example.edu", showDate: DATE, on: false });
    expect(mocks.deleteMany).toHaveBeenCalledWith({ where: { showDate: DATE } });
    await expect(setManualEdit({ userId: "u2", email: "otto@example.edu", showDate: DATE, on: true })).rejects.toThrow(/show manager/);
  });

  it("the view names who turned it on", async () => {
    mocks.findUnique.mockResolvedValue({ showDate: DATE, setById: "u1", setAt: new Date("2026-12-10T19:00:00Z") });
    mocks.user.mockResolvedValue({ name: "Sage Smith", nickname: "Sage" });
    expect(await manualEditView(DATE, "otto@example.edu")).toEqual({
      on: true, setByName: "Sage", setAt: "2026-12-10T19:00:00.000Z", canSet: false
    });
  });
});
