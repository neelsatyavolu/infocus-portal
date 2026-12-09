import { handleRouteError } from "@/src/lib/api-errors";
import { ok } from "@/src/lib/http";
import { requireManager } from "@/src/server/applications/access";
import { summarizeInterview } from "@/src/server/applications/interview";

type Context = { params: Promise<{ applicationId: string }> };

/** Summarize the applicant's answers from the pasted interview transcripts, question by question. */
export async function POST(_request: Request, { params }: Context) {
  try {
    const { applicationId } = await params;
    return ok(await summarizeInterview(await requireManager({ applicationId }), applicationId));
  } catch (error) {
    return handleRouteError(error);
  }
}
