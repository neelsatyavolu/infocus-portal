import { beforeEach, describe, expect, it, vi } from "vitest";
import { SHOW_HASHTAGS } from "@/src/lib/show-publication";

const mocks = vi.hoisted(() => ({
  find: vi.fn(), findFirst: vi.fn(), upsert: vi.fn(), update: vi.fn(), updateMany: vi.fn(),
  calendar: vi.fn(), show: vi.fn(), rows: vi.fn(), users: vi.fn(), editJob: vi.fn(),
  mint: vi.fn(), download: vi.fn(), send: vi.fn(), size: vi.fn(), token: vi.fn(), playlists: vi.fn(),
  configured: { value: true }
}));

vi.mock("@/src/lib/prisma", () => ({ prisma: {
  showPublication: { findUnique: mocks.find, findFirst: mocks.findFirst, upsert: mocks.upsert, update: mocks.update, updateMany: mocks.updateMany },
  masterCalendarEntry: { findUnique: mocks.calendar },
  showRolesShow: { findUnique: mocks.show },
  packageProgressRow: { findMany: mocks.rows },
  user: { findMany: mocks.users },
  showEditJob: { findFirst: mocks.editJob }
} }));
vi.mock("@/src/server/show-upload-queue", () => ({ enqueueShowUploads: mocks.send }));
vi.mock("@/src/lib/nas-storage", async (original) => ({
  ...await original<typeof import("@/src/lib/nas-storage")>(),
  isNasStorageEnabled: () => true,
  nasMintUploadSession: mocks.mint,
  nasMintDownloadUrl: mocks.download
}));
vi.mock("@/src/server/youtube-client", async (original) => ({
  ...await original<typeof import("@/src/server/youtube-client")>(),
  youtubePublishingConfig: () => (mocks.configured.value ? { channelId: "channel" } : null),
  youtubeAccessToken: mocks.token, listYoutubePlaylists: mocks.playlists, sourceVideoSize: mocks.size
}));

import {
  attachEditedShow, confirmShowPublication, initShowUpload, showPublicationState
} from "@/src/server/show-publishing";

vi.mock("@/src/server/class-policy", async () => {
  const { DEFAULT_CLASS_POLICY } = await import("@/src/lib/class-policy");
  return { getClassPolicy: vi.fn(async () => DEFAULT_CLASS_POLICY) };
});

const NOW = new Date("2026-09-21T20:00:00Z");
const draft = { id: "pub", showDate: "2026-09-22", status: "DRAFT", nasPath: "Package Storage/Shows/2026-09-22/show.mp4" };
const confirmInput = {
  userId: "u1", showDate: "2026-09-22", title: "InFocus News | Tuesday, September 22nd, 2026",
  description: "Anchors …", publishDate: "2026-09-22", publishTime: "08:30", seasonNumber: 31
};

describe("show publishing service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.send.mockResolvedValue(undefined);
    mocks.configured.value = true;
    mocks.calendar.mockResolvedValue(null);
    mocks.show.mockResolvedValue({ anchors: ["Abby", "Otto Ortiz"] });
    mocks.rows.mockResolvedValue([
      { groupTopic: "School Board Package", finalCutToss: "The board voted on a new schedule. InFocus reporter Sage has more.",
        members: [{ user: { name: "Sage Smith", nickname: "Sage", email: "s@example.edu" } }] }
    ]);
    mocks.users.mockResolvedValue([{ name: "Abby Ames", nickname: null }, { name: "Otto Ortiz", nickname: null }]);
    mocks.editJob.mockResolvedValue(null);
    mocks.findFirst.mockResolvedValue(null);
    mocks.token.mockResolvedValue("token");
    mocks.playlists.mockResolvedValue([
      { id: "PL30", title: "InFocus News | Season 30" }, { id: "PL31", title: "InFocus News | Season 31" },
      { id: "X", title: "Other" }
    ]);
  });

  it("builds draft defaults from anchors, queued packages, and the highest season", async () => {
    mocks.find.mockResolvedValue(null);
    const state = await showPublicationState("2026-09-22");
    expect(state.defaults).toEqual({
      title: "InFocus News | Tuesday, September 22nd, 2026",
      description: "Anchors Abby Ames and Otto Ortiz share campus announcements. The board voted on a new schedule. Reported by Sage Smith." +
        `\n\n${SHOW_HASHTAGS.join(" ")}`,
      publishDate: "2026-09-22",
      publishTime: "08:30",
      seasonNumber: 31,
      existingSeasons: [31, 30]
    });
  });

  it("uses the publish time picked with the latest automatic edit instead of 8:30 on show day", async () => {
    mocks.find.mockResolvedValue(null);
    mocks.editJob.mockResolvedValue({ checks: null, publishAt: new Date("2026-09-23T19:00:00Z") });
    const state = await showPublicationState("2026-09-22");
    expect(state.defaults).toMatchObject({ publishDate: "2026-09-23", publishTime: "12:00" });
    expect(mocks.editJob).toHaveBeenCalledWith({ where: { showDate: "2026-09-22", isTest: false }, orderBy: { createdAt: "desc" }, select: { publishAt: true } });
  });

  it("uses what the anchors said at the throw when the package has no toss", async () => {
    mocks.find.mockResolvedValue(null);
    mocks.rows.mockResolvedValue([
      { groupTopic: "School Board Package", finalCutToss: "", members: [{ user: { name: "Sage Smith", nickname: null, email: null } }] }
    ]);
    mocks.editJob.mockResolvedValue({ checks: { tosses: ["The board met last night. Sage Smith has more."] } });
    const state = await showPublicationState("2026-09-22");
    expect(state.defaults?.description).toBe(
      `Anchors Abby Ames and Otto Ortiz share campus announcements. The board met last night. Reported by Sage Smith.\n\n${SHOW_HASHTAGS.join(" ")}`);
    expect(mocks.editJob).toHaveBeenCalledWith(expect.objectContaining({ where: { showDate: "2026-09-22", status: { in: ["REVIEW", "PUBLISHED"] }, isTest: false } }));
  });

  it("adds the edit's chapters to the description", async () => {
    mocks.find.mockResolvedValue(null);
    mocks.editJob.mockResolvedValue({ checks: { chapters: [
      { title: "Intro", start: 0 }, { title: "Welcome", start: 12 }, { title: "Package: School board", start: 40 }, { title: "Outro", start: 200 }
    ] } });
    const state = await showPublicationState("2026-09-22");
    expect(state.defaults?.description).toContain("\n\n0:00 Intro\n0:12 Welcome\n0:40 Package: School board\n3:20 Outro\n\n#InFocusNews");
  });

  it("suggests a new season on the first show of a new semester", async () => {
    mocks.find.mockResolvedValue(null);
    mocks.findFirst.mockResolvedValue({ seasonNumber: 31, semesterLabel: "2026-27 S1" });
    const state = await showPublicationState("2027-01-12");
    expect(state.defaults?.seasonNumber).toBe(32);
  });

  it("never exposes the upload session", async () => {
    mocks.find.mockResolvedValue({ ...draft, status: "UPLOADING", uploadSessionUrl: "secret", title: "t", description: "d",
      publishAt: new Date("2026-09-22T15:30:00Z"), seasonNumber: 31, videoId: null, lastError: null });
    const state = await showPublicationState("2026-09-22");
    expect(JSON.stringify(state)).not.toContain("secret");
    expect(state.defaults).toBeNull();
  });

  it("refuses a new upload once the show was sent to YouTube", async () => {
    mocks.find.mockResolvedValue({ ...draft, status: "SCHEDULED" });
    await expect(initShowUpload({ userId: "u1", showDate: "2026-09-22", fileName: "show.mp4" }))
      .rejects.toMatchObject({ status: 409 });
    expect(mocks.mint).not.toHaveBeenCalled();
  });

  it("creates a draft pointing at the new Drive file", async () => {
    mocks.find.mockResolvedValue(null);
    mocks.mint.mockResolvedValue({ path: "Package Storage/Shows/2026-09-22/show-x.mp4", uploadUrl: "u" });
    await initShowUpload({ userId: "u1", showDate: "2026-09-22", fileName: "show.mp4" });
    expect(mocks.mint.mock.calls[0][0]).toMatch(/^Package Storage\/Shows\/2026-09-22\/show-[a-z0-9]+\.mp4$/);
    expect(mocks.upsert).toHaveBeenCalledWith(expect.objectContaining({
      create: expect.objectContaining({ showDate: "2026-09-22", nasPath: "Package Storage/Shows/2026-09-22/show-x.mp4" })
    }));
  });

  it("confirms a draft, pins metadata, and starts the worker", async () => {
    mocks.find.mockResolvedValueOnce(draft).mockResolvedValue({ ...draft, status: "UPLOADING", title: "t", description: "d",
      publishAt: new Date("2026-09-22T15:30:00Z"), seasonNumber: 31, videoId: null, lastError: null });
    mocks.size.mockResolvedValue(100);
    mocks.updateMany.mockResolvedValue({ count: 1 });
    await confirmShowPublication(confirmInput, NOW);
    expect(mocks.updateMany).toHaveBeenCalledWith({
      where: { id: "pub", status: "DRAFT" },
      data: expect.objectContaining({
        status: "UPLOADING", publishAt: new Date("2026-09-22T15:30:00Z"), seasonNumber: 31,
        semesterLabel: "2026-27 S1", channelId: "channel"
      })
    });
    expect(mocks.send).toHaveBeenCalledWith(["pub"]);
  });

  it("puts the show back to draft when it cannot be queued, so Schedule can be pressed again", async () => {
    mocks.find.mockResolvedValue(draft);
    mocks.size.mockResolvedValue(100);
    mocks.updateMany.mockResolvedValue({ count: 1 });
    mocks.send.mockRejectedValue(new Error("queue down"));
    await expect(confirmShowPublication(confirmInput, NOW)).rejects.toThrow("Try again");
    expect(mocks.update).toHaveBeenCalledWith({ where: { id: "pub" }, data: { status: "DRAFT" } });
  });

  it("rejects a past publish time and an unfinished Drive upload", async () => {
    mocks.find.mockResolvedValue(draft);
    await expect(confirmShowPublication({ ...confirmInput, publishDate: "2026-09-20" }, NOW))
      .rejects.toThrow("future");
    mocks.size.mockRejectedValue(new Error("no range"));
    await expect(confirmShowPublication(confirmInput, NOW)).rejects.toThrow("InFocus Drive");
    expect(mocks.send).not.toHaveBeenCalled();
  });
  it("attachEditedShow creates a draft with the edited path", async () => {
    mocks.find.mockResolvedValue(null);
    await attachEditedShow({ userId: "u1", showDate: "2026-09-22", nasPath: "Package Storage/Shows/2026-09-22/edit-a.mp4" });
    expect(mocks.upsert).toHaveBeenCalledWith({
      where: { showDate: "2026-09-22" },
      update: expect.objectContaining({ nasPath: "Package Storage/Shows/2026-09-22/edit-a.mp4", createdById: "u1" }),
      create: expect.objectContaining({
        showDate: "2026-09-22", nasPath: "Package Storage/Shows/2026-09-22/edit-a.mp4", description: "",
        title: "InFocus News | Tuesday, September 22nd, 2026", publishAt: new Date("2026-09-22T15:30:00Z")
      })
    });
    expect(mocks.mint).not.toHaveBeenCalled();
  });

  it("attachEditedShow refuses non-draft", async () => {
    mocks.find.mockResolvedValue({ ...draft, status: "SCHEDULED" });
    await expect(attachEditedShow({ userId: "u1", showDate: "2026-09-22", nasPath: "Package Storage/Shows/2026-09-22/edit-a.mp4" }))
      .rejects.toMatchObject({ status: 409 });
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
});
