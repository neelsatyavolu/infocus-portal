import { handleRouteError } from "@/src/lib/api-errors";
import { rubricInputSchema } from "@/src/lib/grading-rubrics";
import { ok } from "@/src/lib/http";
import { deleteRubric, requireRubricUser, updateRubric } from "@/src/server/grading-rubrics";

type Params = { params: Promise<{ id: string }> };

export async function PUT(request: Request, { params }: Params) {
  try {
    const userId = await requireRubricUser();
    const { id } = await params;
    const input = rubricInputSchema.parse(await request.json());
    return ok({ rubric: await updateRubric(userId, id, input) });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const userId = await requireRubricUser();
    const { id } = await params;
    await deleteRubric(userId, id);
    return ok({ deleted: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
