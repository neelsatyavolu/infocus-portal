import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  findMany: vi.fn(), updateMany: vi.fn(), overrides: vi.fn(), load: vi.fn(), submitted: vi.fn()
}));
vi.mock("@/src/lib/prisma", () => ({ prisma: { teleprompterSection: { findMany: m.findMany, updateMany: m.updateMany } } }));
vi.mock("@/src/server/show-schedule", () => ({ loadScheduleOverrides: m.overrides }));
vi.mock("@/src/server/teleprompter-bulletin", () => ({ loadA2Bulletin: m.load }));
vi.mock("@/src/server/announcement-submissions", () => ({ fetchSubmittedAnnouncements: m.submitted }));
import { refreshTomorrowBulletins } from "@/src/server/teleprompter-bulletin-refresh";

// Tuesday Dec 8, 2026, 7 PM Pacific; Wednesday Dec 9 is a show day.
const TUESDAY_EVENING = new Date("2026-12-09T03:00:00Z");

describe("7 PM bulletin refetch", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.overrides.mockResolvedValue(new Map());
    m.findMany.mockResolvedValue([{ id: "a2-1", content: "BULLETIN" }]);
    m.load.mockResolvedValue({ announcements: [{ announcement: "New news for tomorrow." }], autofill: { status: "ok" } });
    m.submitted.mockResolvedValue({ announcements: [{ announcement: "New news for tomorrow." }] });
  });

  it("refetches A2 for tomorrow's show", async () => {
    await expect(refreshTomorrowBulletins(TUESDAY_EVENING)).resolves.toEqual({ status: "refreshed", date: "2026-12-09", sections: 1 });
    expect(m.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { label: "A2", doc: { showDate: new Date("2026-12-09T12:00:00.000Z") } }
    }));
    expect(m.updateMany).toHaveBeenCalledWith({
      where: { id: "a2-1", content: "BULLETIN" },
      data: { content: "BULLETIN\n\nCAM 3\n[ANCHOR]\nNew news for tomorrow." }
    });
  });

  it("does nothing when tomorrow isn't a show day", async () => {
    // Wednesday evening: Thursday is not a show day.
    await expect(refreshTomorrowBulletins(new Date("2026-12-10T03:00:00Z"))).resolves.toMatchObject({ status: "no_show" });
    expect(m.findMany).not.toHaveBeenCalled();
  });

  it("leaves A2 alone when announcements can't be loaded", async () => {
    m.load.mockResolvedValue({ announcements: [], autofill: { status: "unavailable", message: "down" } });
    await expect(refreshTomorrowBulletins(TUESDAY_EVENING)).resolves.toMatchObject({ status: "unavailable" });
    expect(m.updateMany).not.toHaveBeenCalled();
  });

  it("skips when the show has no teleprompter doc yet", async () => {
    m.findMany.mockResolvedValue([]);
    await expect(refreshTomorrowBulletins(TUESDAY_EVENING)).resolves.toMatchObject({ status: "no_doc" });
    expect(m.load).not.toHaveBeenCalled();
  });
});
