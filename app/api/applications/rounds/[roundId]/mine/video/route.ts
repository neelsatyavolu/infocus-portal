import { z } from "zod";
import { handleRouteError } from "@/src/lib/api-errors";
import { okNoStore } from "@/src/lib/http";
import { getApplicationsViewer } from "@/src/server/applications/access";
import { startVideoUpload } from "@/src/server/applications/applicant";

type Context = { params: Promise<{ roundId: string }> };

const schema = z.object({ name: z.string().min(1).max(200), size: z.number().int().positive() });

/** Start an upload of the signed-in applicant's video straight to InFocus Drive. */
export async function POST(request: Request, { params }: Context) {
  try {
    const { roundId } = await params;
    const viewer = await getApplicationsViewer();
    return okNoStore(await startVideoUpload(viewer, roundId, schema.parse(await request.json())));
  } catch (error) {
    return handleRouteError(error);
  }
}
