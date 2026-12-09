import { z } from "zod";
import { handleRouteError } from "@/src/lib/api-errors";
import { ok } from "@/src/lib/http";
import { requireManager } from "@/src/server/applications/access";
import { setFeedbackGrade } from "@/src/server/applications/interview";

type Context = { params: Promise<{ applicationId: string }> };

const schema = z.object({ score: z.number().int().min(0).max(100).nullable() });

/** The signed-in exec's 0–100 grade of this applicant's rough-cut feedback (null clears it). */
export async function PUT(request: Request, { params }: Context) {
  try {
    const { applicationId } = await params;
    const { score } = schema.parse(await request.json());
    await setFeedbackGrade(await requireManager({ applicationId }), applicationId, score);
    return ok({ score });
  } catch (error) {
    return handleRouteError(error);
  }
}
