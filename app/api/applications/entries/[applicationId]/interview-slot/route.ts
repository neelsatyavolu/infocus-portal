import { z } from "zod";
import { handleRouteError } from "@/src/lib/api-errors";
import { ok } from "@/src/lib/http";
import { requireManager } from "@/src/server/applications/access";
import { setInterviewSlot } from "@/src/server/applications/interview-slots";

type Context = { params: Promise<{ applicationId: string }> };

const schema = z.object({ slotId: z.string().trim().min(1).max(40).nullable() });

/** Move one applicant into an interview slot, or out of theirs (null). */
export async function PUT(request: Request, { params }: Context) {
  try {
    const { applicationId } = await params;
    const { slotId } = schema.parse(await request.json());
    await setInterviewSlot(await requireManager({ applicationId }), applicationId, slotId);
    return ok({ slotId });
  } catch (error) {
    return handleRouteError(error);
  }
}
