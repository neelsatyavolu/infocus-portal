import { z } from "zod";
import { handleRouteError } from "@/src/lib/api-errors";
import { ok } from "@/src/lib/http";
import { requireMeetingViewer } from "@/src/server/meetings-access";
import { loadGradingPackage } from "@/src/server/meetings-grading";

export const dynamic = "force-dynamic";

const mediaIdSchema = z.string().min(1).max(128);

type Context = { params: Promise<{ mediaId: string }> };

/** The package whose Final Cut is playing in the call, with its grade panel (execs only). */
export async function GET(_request: Request, { params }: Context) {
  try {
    const viewer = await requireMeetingViewer();
    const { mediaId } = await params;
    return ok(await loadGradingPackage(viewer, mediaIdSchema.parse(mediaId)));
  } catch (error) {
    return handleRouteError(error);
  }
}
