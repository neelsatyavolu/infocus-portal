import { handleRouteError } from "@/src/lib/api-errors";
import { ok } from "@/src/lib/http";
import { requireManager } from "@/src/server/applications/access";
import { queueRoundAiDetection } from "@/src/server/applications/ai-detection";

type Context = { params: Promise<{ roundId: string }> };

/** Check AI writing: queue the Pangram scan for every submitted application in the round. */
export async function POST(_request: Request, { params }: Context) {
  try {
    const { roundId } = await params;
    return ok(await queueRoundAiDetection(await requireManager({ roundId }), roundId));
  } catch (error) {
    return handleRouteError(error);
  }
}
