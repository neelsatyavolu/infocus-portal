import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ findMany: vi.fn(), showTossFindMany: vi.fn() }));
vi.mock("@/src/lib/prisma", () => ({
  prisma: { packageProgressRow: { findMany: mocks.findMany }, showToss: { findMany: mocks.showTossFindMany } }
}));
vi.mock("@/src/server/show-schedule", () => ({ listUpcomingShowDays: vi.fn() }));
import { buildPackageSectionContent } from "@/src/server/teleprompter-packages";

const SHOW = new Date("2026-12-09T00:00:00Z");
const PACKAGE = {
  groupTopic: "Airport Day",
  finalCutToss: "InFocus reporters Abby and Otto went there.",
  finalCutMediaItem: null,
  members: []
};

describe("A3 with a show's own toss", () => {
  beforeEach(() => vi.clearAllMocks());

  it("fills A3 from the show toss with nothing queued", async () => {
    mocks.findMany.mockResolvedValue([]);
    mocks.showTossFindMany.mockResolvedValue([{ date: "2026-12-09", toss: "Here's our midterm recap." }]);
    const content = await buildPackageSectionContent(SHOW);
    expect(content).toContain("Here's our midterm recap.");
    expect(content).not.toContain("[INSERT PACKAGE TOSS]");
  });

  it("puts the show toss before a queued package's toss", async () => {
    mocks.findMany.mockResolvedValue([PACKAGE]);
    mocks.showTossFindMany.mockResolvedValue([{ date: "2026-12-09", toss: "Here's our midterm recap." }]);
    const content = await buildPackageSectionContent(SHOW);
    expect(content.indexOf("Here's our midterm recap.")).toBeGreaterThanOrEqual(0);
    expect(content.indexOf("Here's our midterm recap.")).toBeLessThan(content.indexOf(PACKAGE.finalCutToss));
  });

  it("uses the package toss alone when the show has none", async () => {
    mocks.findMany.mockResolvedValue([PACKAGE]);
    mocks.showTossFindMany.mockResolvedValue([]);
    const content = await buildPackageSectionContent(SHOW);
    expect(content).toContain(PACKAGE.finalCutToss);
  });
});
