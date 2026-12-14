import { handleRouteError } from "@/src/lib/api-errors";
import { ok } from "@/src/lib/http";
import { requireMeetingViewer } from "@/src/server/meetings-access";
import { listGradingQueue } from "@/src/server/meetings-grading";

export const dynamic = "force-dynamic";

/** Grading session queue: Final Cuts a required grader hasn't finished (execs only). */
export async function GET() {
  try {
    const viewer = await requireMeetingViewer();
    return ok(await listGradingQueue(viewer));
  } catch (error) {
    return handleRouteError(error);
  }
}
