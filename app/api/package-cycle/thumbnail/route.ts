import { handleRouteError } from "@/src/lib/api-errors";
import { requireUserId, syncUserProfile } from "@/src/lib/auth";
import { fail, ok } from "@/src/lib/http";
import { getPlatformAccess } from "@/src/lib/platform-admin";
import { FINAL_CUT_THUMBNAIL_MAX_BYTES, saveFinalCutThumbnail } from "@/src/server/final-cut-thumbnail";

/** The Final Cut frame the group picked: a JPEG under 2 MB, posted as form fields rowId and file. */
export async function POST(request: Request) {
  try {
    const userId = await requireUserId();
    const user = await syncUserProfile(userId);
    const access = await getPlatformAccess(user.email);
    const form = await request.formData();
    const rowId = form.get("rowId");
    const file = form.get("file");
    if (typeof rowId !== "string" || !rowId || !file || typeof file === "string") return fail("Pick a frame first.", 400);
    if (file.type !== "image/jpeg") return fail("The thumbnail must be a JPEG.", 400);
    if (file.size === 0 || file.size > FINAL_CUT_THUMBNAIL_MAX_BYTES) return fail("The thumbnail must be under 2 MB.", 400);
    await saveFinalCutThumbnail({ rowId, userId, role: access.role, image: file });
    return ok({ ok: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
