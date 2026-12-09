import type { PlatformRole } from "@prisma/client";
import { producerMayActOnPackage } from "@/src/lib/package-producer-assignment";
import { nasPosterPath, nasUploadBytes } from "@/src/lib/nas-storage";
import { prisma } from "@/src/lib/prisma";

/** YouTube refuses custom thumbnails over 2 MB. */
export const FINAL_CUT_THUMBNAIL_MAX_BYTES = 2 * 1024 * 1024;

/**
 * Saves the frame the group picked as the current Final Cut version's poster.jpg and marks that version as chosen.
 * Same people as the toss: group members, and producers who can act on the package.
 */
export async function saveFinalCutThumbnail(input: {
  rowId: string;
  userId: string;
  role: PlatformRole | null;
  image: Blob;
}) {
  const row = await prisma.packageProgressRow.findUnique({
    where: { id: input.rowId },
    select: {
      assignedProducerUserId: true,
      members: { select: { userId: true } },
      finalCutMediaItem: { select: { currentVersion: { select: { id: true, storageProvider: true, nasPath: true } } } }
    }
  });
  if (!row) throw new Error("NOT_FOUND");
  const isMember = row.members.some((member) => member.userId === input.userId);
  if (!isMember && !producerMayActOnPackage(input.role, input.userId, row)) throw new Error("FORBIDDEN");
  const version = row.finalCutMediaItem?.currentVersion;
  if (!version) throw new Error("CONFLICT");
  if (version.storageProvider !== "NAS" || !version.nasPath) throw new Error("BAD_REQUEST");

  await nasUploadBytes(nasPosterPath(version.nasPath), input.image, "poster.jpg", "image/jpeg");
  await prisma.packageProgressRow.update({
    where: { id: input.rowId },
    data: { finalCutThumbnailVersionId: version.id }
  });
}
