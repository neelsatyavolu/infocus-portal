import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ row: vi.fn(), update: vi.fn(), upload: vi.fn() }));
vi.mock("@/src/lib/prisma", () => ({ prisma: { packageProgressRow: { findUnique: mocks.row, update: mocks.update } } }));
vi.mock("@/src/lib/nas-storage", async (original) => ({
  ...await original<typeof import("@/src/lib/nas-storage")>(),
  nasUploadBytes: mocks.upload
}));
import { saveFinalCutThumbnail } from "@/src/server/final-cut-thumbnail";

const image = new Blob([new Uint8Array([1, 2, 3])], { type: "image/jpeg" });
const finalCut = { currentVersion: { id: "v2", storageProvider: "NAS", nasPath: "Cycle 1/Final Cut/airport final.mp4" } };

describe("saveFinalCutThumbnail", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.row.mockResolvedValue({ assignedProducerUserId: "producer", members: [{ userId: "abby" }], finalCutMediaItem: finalCut });
    mocks.update.mockResolvedValue({});
    mocks.upload.mockResolvedValue(undefined);
  });

  it("saves the frame as the current version's poster and marks that version chosen", async () => {
    await saveFinalCutThumbnail({ rowId: "row", userId: "abby", role: null, image });
    expect(mocks.upload).toHaveBeenCalledWith("Cycle 1/Final Cut/airport final.poster.jpg", image, "poster.jpg", "image/jpeg");
    expect(mocks.update).toHaveBeenCalledWith({ where: { id: "row" }, data: { finalCutThumbnailVersionId: "v2" } });
  });

  it("refuses people outside the group who can't act on the package", async () => {
    await expect(saveFinalCutThumbnail({ rowId: "row", userId: "otto", role: null, image })).rejects.toThrow("FORBIDDEN");
    expect(mocks.upload).not.toHaveBeenCalled();
  });

  it("needs an uploaded Final Cut stored on Drive", async () => {
    mocks.row.mockResolvedValue({ members: [{ userId: "abby" }], finalCutMediaItem: null });
    await expect(saveFinalCutThumbnail({ rowId: "row", userId: "abby", role: null, image })).rejects.toThrow("CONFLICT");
    mocks.row.mockResolvedValue({ members: [{ userId: "abby" }],
      finalCutMediaItem: { currentVersion: { id: "v1", storageProvider: "BUNNY", nasPath: null } } });
    await expect(saveFinalCutThumbnail({ rowId: "row", userId: "abby", role: null, image })).rejects.toThrow("BAD_REQUEST");
    expect(mocks.update).not.toHaveBeenCalled();
  });
});
