import { z } from "zod";
import { handleRouteError } from "@/src/lib/api-errors";
import { requireUserId, syncUserProfile } from "@/src/lib/auth";
import { ok } from "@/src/lib/http";
import { getPlatformAccess, hasPlatformRole, isPlatformSuperAdmin } from "@/src/lib/platform-admin";
import { getSkipAdviserReview, setSkipAdviserReview } from "@/src/server/skip-adviser-review";

const payloadSchema = z.object({ on: z.boolean() });

async function requireAccess() {
  const user = await syncUserProfile(await requireUserId());
  return getPlatformAccess(user.email);
}

/** Admin → Skip Stage 2. Producers can read it; only a super admin can change it. */
export async function GET() {
  try {
    const access = await requireAccess();
    if (!hasPlatformRole(access.role, "ASSOCIATE_PRODUCER")) throw new Error("FORBIDDEN");
    return ok({ on: await getSkipAdviserReview(), canEdit: isPlatformSuperAdmin(access.role) });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const access = await requireAccess();
    if (!isPlatformSuperAdmin(access.role)) throw new Error("FORBIDDEN");
    const { on } = payloadSchema.parse(await request.json());
    const result = await setSkipAdviserReview(on);
    return ok({ on: result.skipAdviserReview, moved: result.moved });
  } catch (error) {
    return handleRouteError(error);
  }
}
