import { z } from "zod";
import { requireUserId, syncUserProfile } from "@/src/lib/auth";
import { handleRouteError } from "@/src/lib/api-errors";
import { seesChristmasBoard } from "@/src/lib/christmas-board";
import { okUnmapped } from "@/src/lib/http";
import { getPlatformAccess } from "@/src/lib/platform-admin";
import { userDisplayName } from "@/src/lib/user-display";
import { loadChristmasReviewRows, setChristmasReviewFlag } from "@/src/server/christmas";
import { mayGrantExtensions } from "@/src/server/extension-requests";
import { getHolidayContests } from "@/src/server/holiday-contests";

const reviewSchema = z.object({ userId: z.string().min(1).max(200), flagged: z.boolean() });

/**
 * Execs flag a Christmas leaderboard account (off the board, can't win) or clear it. The review
 * list shows everyone's totals, so while the board is dark only the super admin may.
 */
export async function POST(request: Request) {
  try {
    const userId = await requireUserId();
    const user = await syncUserProfile(userId);
    const access = await getPlatformAccess(user.email);
    if (!mayGrantExtensions(access.role) || !seesChristmasBoard(new Date(), access.role, (await getHolidayContests()).christmas)) throw new Error("FORBIDDEN");
    const parsed = reviewSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new Error("BAD_REQUEST");
    await setChristmasReviewFlag({ ...parsed.data, by: userDisplayName(user, "an exec") });
    return okUnmapped({ review: await loadChristmasReviewRows() });
  } catch (error) {
    return handleRouteError(error);
  }
}
