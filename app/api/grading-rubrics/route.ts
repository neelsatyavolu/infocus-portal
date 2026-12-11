import { handleRouteError } from "@/src/lib/api-errors";
import { rubricInputSchema } from "@/src/lib/grading-rubrics";
import { ok } from "@/src/lib/http";
import { createRubric, listRubrics, requireRubricUser } from "@/src/server/grading-rubrics";

/** The signed-in executive's own quality rubrics (the presets come from code, not here). */
export async function GET() {
  try {
    const userId = await requireRubricUser();
    return ok({ rubrics: await listRubrics(userId) });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const userId = await requireRubricUser();
    const input = rubricInputSchema.parse(await request.json());
    return ok({ rubric: await createRubric(userId, input) }, 201);
  } catch (error) {
    return handleRouteError(error);
  }
}
