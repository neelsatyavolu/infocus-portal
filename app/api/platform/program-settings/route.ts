import { z } from "zod";
import { handleRouteError } from "@/src/lib/api-errors";
import { requireUserId, syncUserProfile } from "@/src/lib/auth";
import { ok } from "@/src/lib/http";
import { getPlatformAccess, hasPlatformRole } from "@/src/lib/platform-admin";
import { cycleCountsSchema } from "@/src/lib/cycle-counts";
import { getCycleCounts, setCycleCounts } from "@/src/server/program-settings";

const payloadSchema = z.object({ cycleCounts: cycleCountsSchema });

export async function GET() {
  try {
    const userId = await requireUserId();
    const user = await syncUserProfile(userId);
    const access = await getPlatformAccess(user.email);

    if (!hasPlatformRole(access.role, "ASSOCIATE_PRODUCER")) {
      throw new Error("FORBIDDEN");
    }

    return ok({
      cycleCounts: await getCycleCounts(),
      canEdit: hasPlatformRole(access.role, "EXECUTIVE_PRODUCER")
    });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const userId = await requireUserId();
    const user = await syncUserProfile(userId);
    const access = await getPlatformAccess(user.email);

    // Cycle count changes the shape of every grade, so it is executive-only.
    if (!hasPlatformRole(access.role, "EXECUTIVE_PRODUCER")) {
      throw new Error("FORBIDDEN");
    }

    const payload = payloadSchema.parse(await request.json());
    return ok({ cycleCounts: await setCycleCounts(payload.cycleCounts) });
  } catch (error) {
    return handleRouteError(error);
  }
}
