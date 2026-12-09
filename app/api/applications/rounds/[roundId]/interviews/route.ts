import { handleRouteError } from "@/src/lib/api-errors";
import { ok } from "@/src/lib/http";
import { requireManager } from "@/src/server/applications/access";
import { autoAssignInterviews } from "@/src/server/applications/interview-slots";

type Context = { params: Promise<{ roundId: string }> };

/** Auto-assign interview slots to every submitted applicant who doesn't have one. */
export async function POST(_request: Request, { params }: Context) {
  try {
    const { roundId } = await params;
    return ok(await autoAssignInterviews(await requireManager({ roundId }), roundId));
  } catch (error) {
    return handleRouteError(error);
  }
}
