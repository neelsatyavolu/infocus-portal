import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireUserId: vi.fn(), syncUserProfile: vi.fn(), getPlatformAccess: vi.fn(),
  listUpcomingShowDays: vi.fn(), upsert: vi.fn(), deleteMany: vi.fn()
}));
vi.mock("@/src/lib/auth", () => ({ requireUserId: mocks.requireUserId, syncUserProfile: mocks.syncUserProfile }));
vi.mock("@/src/lib/platform-admin", async (original) => ({
  ...await original<typeof import("@/src/lib/platform-admin")>(), getPlatformAccess: mocks.getPlatformAccess
}));
vi.mock("@/src/lib/prisma", () => ({ prisma: { showToss: { upsert: mocks.upsert, deleteMany: mocks.deleteMany } } }));
vi.mock("@/src/server/show-schedule", () => ({ listUpcomingShowDays: mocks.listUpcomingShowDays }));
import { PUT } from "@/app/api/package-cycle/queue/show-toss/route";

const save = (toss: unknown, date = "2026-12-09") => PUT(
  new Request("https://infocus.test/api/package-cycle/queue/show-toss", {
    method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ date, toss })
  })
);

describe("toss on a show with nothing queued", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireUserId.mockResolvedValue("user");
    mocks.syncUserProfile.mockResolvedValue({ id: "user", email: "user@example.edu" });
    mocks.getPlatformAccess.mockResolvedValue({ role: "ASSOCIATE_PRODUCER" });
    mocks.listUpcomingShowDays.mockResolvedValue([{ date: "2026-12-09", label: "Recap" }]);
    mocks.upsert.mockImplementation(({ create }: { create: { toss: string } }) => Promise.resolve({ toss: create.toss }));
  });

  it("saves a cleaned-up toss for an upcoming show", async () => {
    const response = await save("  Here's   our recap.  ");
    expect(response.status).toBe(200);
    expect(mocks.upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { date: "2026-12-09" }, create: { date: "2026-12-09", toss: "Here's our recap." }
    }));
    expect((await response.json()).data).toEqual({ toss: "Here's our recap." });
  });

  it("clears the toss when it is blank", async () => {
    const response = await save("   ");
    expect(response.status).toBe(200);
    expect(mocks.deleteMany).toHaveBeenCalledWith({ where: { date: "2026-12-09" } });
    expect(mocks.upsert).not.toHaveBeenCalled();
  });

  it("rejects cue characters and days that aren't upcoming shows", async () => {
    expect((await save("Hold {HOLD}")).status).toBe(400);
    expect((await save("A toss.", "2026-12-10")).status).toBeGreaterThanOrEqual(400);
    expect(mocks.upsert).not.toHaveBeenCalled();
  });

  it("is for producers only", async () => {
    mocks.getPlatformAccess.mockResolvedValue({ role: null });
    expect((await save("A toss.")).status).toBe(403);
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
});
