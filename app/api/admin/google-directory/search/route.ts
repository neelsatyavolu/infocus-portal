import { z } from "zod";
import { handleRouteError } from "@/src/lib/api-errors";
import { okNoStore } from "@/src/lib/http";
import { getRequestKey, limitByKey } from "@/src/lib/rate-limit";
import { searchGoogleDirectory } from "@/src/server/google-directory";
import { requireAccountManager } from "@/src/server/google-directory-access";

const querySchema = z.string().trim().min(2).max(120);

/** Admin → Add person: school directory matches for a name or email (`?q=`). */
export async function GET(request: Request) {
  try {
    await requireAccountManager();
    const rate = limitByKey(getRequestKey(request, "admin:directory:search"), { max: 240, windowMs: 60_000 });
    if (!rate.allowed) throw new Error("TOO_MANY_REQUESTS");
    const parsed = querySchema.safeParse(new URL(request.url).searchParams.get("q") ?? "");
    if (!parsed.success) throw new Error("BAD_REQUEST");
    const people = await searchGoogleDirectory(parsed.data);
    return okNoStore({ connected: people !== null, people: people ?? [] });
  } catch (error) {
    return handleRouteError(error);
  }
}
