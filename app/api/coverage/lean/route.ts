import { handleRouteError } from "@/src/lib/api-errors";
import { requireUserId, syncUserProfile } from "@/src/lib/auth";
import { ok } from "@/src/lib/http";
import { inngest } from "@/src/lib/inngest";
import { getPlatformAccess, hasPlatformRole } from "@/src/lib/platform-admin";
import { LEAN_CHECK_EVENT, latestLeanRun, startLeanRun } from "@/src/server/coverage-lean";

/** Executive producers, the adviser and super admin: the lean check is a newsroom self-check. */
async function requireExecutive() {
  const userId = await requireUserId();
  const user = await syncUserProfile(userId);
  const access = await getPlatformAccess(user.email);
  if (!hasPlatformRole(access.role, "EXECUTIVE_PRODUCER")) throw new Error("FORBIDDEN");
  return userId;
}

/** The newest political-lean check (Coverage → Political lean): status, progress and report. */
export async function GET() {
  try {
    await requireExecutive();
    return ok({ run: await latestLeanRun() });
  } catch (error) {
    return handleRouteError(error);
  }
}

/** Starts a check, or returns the one already running. */
export async function POST() {
  try {
    const userId = await requireExecutive();
    const result = await startLeanRun(userId, async (runId) => {
      await inngest.send({ name: LEAN_CHECK_EVENT, data: { runId } });
    });
    return ok({ ...result, run: await latestLeanRun() });
  } catch (error) {
    return handleRouteError(error);
  }
}
