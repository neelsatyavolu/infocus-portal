import { z } from "zod";
import { handleRouteError } from "@/src/lib/api-errors";
import { ok } from "@/src/lib/http";
import { requireReviewer } from "@/src/server/applications/access";
import { OVERVIEW_NOTE_MAX } from "@/src/lib/applications/desk";
import { setOverviewNote } from "@/src/server/applications/overview-note";

type Context = { params: Promise<{ applicationId: string }> };

const schema = z.object({ text: z.string().max(OVERVIEW_NOTE_MAX) });

/** Save the signed-in reviewer's private overview note on this applicant (empty clears it). */
export async function PUT(request: Request, { params }: Context) {
  try {
    const { applicationId } = await params;
    const { text } = schema.parse(await request.json());
    await setOverviewNote(await requireReviewer({ applicationId }), applicationId, text);
    return ok({ saved: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
