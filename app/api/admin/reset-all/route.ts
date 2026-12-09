import { z } from "zod";
import { handleRouteError } from "@/src/lib/api-errors";
import { requireUserId, syncUserProfile } from "@/src/lib/auth";
import { FULL_RESET_CATEGORIES, FULL_RESET_CONFIRM } from "@/src/lib/full-reset";
import { fail, ok } from "@/src/lib/http";
import { getPlatformAccess } from "@/src/lib/platform-admin";
import { FullResetError, previewFullReset, resetAll } from "@/src/server/full-reset";

export const maxDuration = 60;

const resetSchema = z.object({
  confirm: z.literal(FULL_RESET_CONFIRM),
  categories: z.array(z.enum(FULL_RESET_CATEGORIES)).min(1)
});

async function requireResetAccess() {
  const userId = await requireUserId();
  const user = await syncUserProfile(userId);
  const access = await getPlatformAccess(user.email);
  if (!access.canManagePlatformRoles) {
    throw new Error("FORBIDDEN");
  }
  return userId;
}

/** GET — what Reset all would remove in each category, for the confirm dialog. */
export async function GET() {
  try {
    const userId = await requireResetAccess();
    return ok(await previewFullReset(userId));
  } catch (error) {
    return handleRouteError(error);
  }
}

/** POST { confirm: "RESET ALL", categories } — super admin and adviser only. */
export async function POST(request: Request) {
  try {
    const userId = await requireResetAccess();
    const parsed = resetSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      throw new Error("BAD_REQUEST");
    }
    return ok(await resetAll({ categories: parsed.data.categories, actorUserId: userId }));
  } catch (error) {
    if (error instanceof FullResetError) {
      return fail(error.message, error.status);
    }
    return handleRouteError(error);
  }
}
