import { z } from "zod";
import { handleRouteError } from "@/src/lib/api-errors";
import { requireUserId, syncUserProfile } from "@/src/lib/auth";
import { ok } from "@/src/lib/http";
import { getPlatformAccess } from "@/src/lib/platform-admin";
import { loadTurnInReopen, setTurnInReopen } from "@/src/server/turn-in-reopen";

const bodySchema = z.object({
  rowId: z.string().min(1),
  /** ISO end of the reopen; null ends it now. */
  until: z.string().datetime({ offset: true }).nullable()
});

async function requireAdmin() {
  const userId = await requireUserId();
  const user = await syncUserProfile(userId);
  const access = await getPlatformAccess(user.email);
  if (!access.canManagePlatformRoles) throw new Error("FORBIDDEN");
}

/** Admin → Overview: packages of the closed semester and their reopens. */
export async function GET() {
  try {
    await requireAdmin();
    return ok(await loadTurnInReopen());
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin();
    const payload = bodySchema.parse(await request.json());
    const row = await setTurnInReopen(payload.rowId, payload.until ? new Date(payload.until) : null);
    return ok({ ok: true, reopenedUntil: row.turnInReopenedUntil?.toISOString() ?? null });
  } catch (error) {
    return handleRouteError(error);
  }
}
