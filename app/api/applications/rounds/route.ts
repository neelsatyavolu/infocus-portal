import { z } from "zod";
import { applicationKindSchema } from "@/src/lib/applications/config";
import { handleRouteError } from "@/src/lib/api-errors";
import { ok } from "@/src/lib/http";
import { requireManager } from "@/src/server/applications/access";
import { createRound } from "@/src/server/applications/rounds";

const schema = z.object({ kind: applicationKindSchema.default("producer"), title: z.string().trim().max(120).default("") });

/** Create a hidden draft round from the producer or manager template (EPs + super admin). */
export async function POST(request: Request) {
  try {
    const viewer = await requireManager();
    const { kind, title } = schema.parse(await request.json());
    const round = await createRound(viewer, kind, title);
    return ok({ id: round.id }, 201);
  } catch (error) {
    return handleRouteError(error);
  }
}
