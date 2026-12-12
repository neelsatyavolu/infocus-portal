import { z } from "zod";
import { handleRouteError } from "@/src/lib/api-errors";
import { requireUserId, syncUserProfile } from "@/src/lib/auth";
import { ok } from "@/src/lib/http";
import { getPlatformAccess, hasPlatformRole } from "@/src/lib/platform-admin";
import { dropQueuedPackageOnPackage } from "@/src/server/publishing-queue";

const schema = z.object({
  rowId: z.string().min(1),
  targetRowId: z.string().min(1)
});

/** Producers drop a queued package onto another one; the packages between shift a show. */
export async function POST(request: Request) {
  try {
    const userId = await requireUserId();
    const user = await syncUserProfile(userId);
    const access = await getPlatformAccess(user.email);
    if (!hasPlatformRole(access.role, "ASSOCIATE_PRODUCER")) {
      throw new Error("FORBIDDEN");
    }

    const payload = schema.parse(await request.json());
    const moved = await dropQueuedPackageOnPackage(payload.rowId, payload.targetRowId);
    return ok({ moved });
  } catch (error) {
    return handleRouteError(error);
  }
}
