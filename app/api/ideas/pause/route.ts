import { z } from "zod";
import { handleRouteError } from "@/src/lib/api-errors";
import { requireUserId, syncUserProfile } from "@/src/lib/auth";
import { ok } from "@/src/lib/http";
import { getPlatformAccess, hasPlatformRole } from "@/src/lib/platform-admin";
import { updateProgramConfig } from "@/src/server/program-settings";

const schema = z.object({ paused: z.boolean() });

/** Execs (EP, adviser, super admin) pause or resume the story-ideas lookup on /ideas. */
export async function PUT(request: Request) {
  try {
    const user = await syncUserProfile(await requireUserId());
    const access = await getPlatformAccess(user.email);
    if (!hasPlatformRole(access.role, "EXECUTIVE_PRODUCER")) throw new Error("FORBIDDEN");
    const { paused } = schema.parse(await request.json());
    const config = await updateProgramConfig({ ideasPaused: paused });
    return ok({ paused: config.ideasPaused });
  } catch (error) {
    return handleRouteError(error);
  }
}
