import { z } from "zod";
import { handleRouteError } from "@/src/lib/api-errors";
import { requireUserId, syncUserProfile } from "@/src/lib/auth";
import { fail, ok } from "@/src/lib/http";
import { TOSS_MAX_LENGTH, tossError } from "@/src/lib/package-toss";
import { getPlatformAccess, hasPlatformRole } from "@/src/lib/platform-admin";
import { DATE_KEY_PATTERN } from "@/src/lib/show-assignment";
import { setShowToss } from "@/src/server/show-toss";

const schema = z.object({
  date: z.string().regex(DATE_KEY_PATTERN),
  toss: z.string().max(TOSS_MAX_LENGTH * 2)
});

/** Producers set a show's own toss, even with nothing queued. A blank toss clears it. */
export async function PUT(request: Request) {
  try {
    const userId = await requireUserId();
    const user = await syncUserProfile(userId);
    const access = await getPlatformAccess(user.email);
    if (!hasPlatformRole(access.role, "ASSOCIATE_PRODUCER")) {
      throw new Error("FORBIDDEN");
    }

    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return fail(`Keep the toss to ${TOSS_MAX_LENGTH} characters or fewer.`, 400);
    const problem = parsed.data.toss.trim() ? tossError(parsed.data.toss) : null;
    if (problem) return fail(problem, 400);
    return ok({ toss: await setShowToss(parsed.data.date, parsed.data.toss) });
  } catch (error) {
    return handleRouteError(error);
  }
}
