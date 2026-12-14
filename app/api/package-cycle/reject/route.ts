import { z } from "zod";
import { handleRouteError } from "@/src/lib/api-errors";
import { requireUserId, syncUserProfile } from "@/src/lib/auth";
import { ok } from "@/src/lib/http";
import { getPlatformAccess } from "@/src/lib/platform-admin";
import { setPackageRejected } from "@/src/server/package-rejection";

const bodySchema = z.object({ rowId: z.string().min(1), rejected: z.boolean() });

export async function POST(request: Request) {
  try {
    const userId = await requireUserId();
    const user = await syncUserProfile(userId);
    const access = await getPlatformAccess(user.email);
    const payload = bodySchema.parse(await request.json());
    const row = await setPackageRejected({
      rowId: payload.rowId,
      rejected: payload.rejected,
      actorUserId: user.id,
      role: access.role
    });
    return ok({ ok: true, rejectedAt: row.rejectedAt?.toISOString() ?? null });
  } catch (error) {
    return handleRouteError(error);
  }
}
