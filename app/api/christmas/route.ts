import { z } from "zod";
import { requireUserId, syncUserProfile } from "@/src/lib/auth";
import { handleRouteError } from "@/src/lib/api-errors";
import {
  acceptsChristmasCatches,
  christmasCarryOverKinds,
  christmasPhase,
  CHRISTMAS_GAME,
  CHRISTMAS_KINDS,
  seesChristmasBoard
} from "@/src/lib/christmas-board";
import { okUnmapped } from "@/src/lib/http";
import { getPlatformAccess } from "@/src/lib/platform-admin";
import { getRequestKey, limitByKey } from "@/src/lib/rate-limit";
import { seasonTotal } from "@/src/lib/seasonal-game";
import { viewerPoints } from "@/src/lib/thanksgiving-board";
import { MAX_CATCHES_PER_BATCH } from "@/src/lib/thanksgiving-guard";
import { loadChristmasContest, loadChristmasReviewRows, settleChristmasContest } from "@/src/server/christmas";
import { mayGrantExtensions } from "@/src/server/extension-requests";
import { getHolidayContests } from "@/src/server/holiday-contests";
import { requireRealUserId } from "@/src/server/native-push-devices";
import { carryOverSeason, loadSeasonBoard, loadSeasonCounts, recordSeasonCatches } from "@/src/server/seasonal-scores";

const catchSchema = z.object({
  kind: z.enum(CHRISTMAS_KINDS),
  at: z.number().finite(),
  age: z.number().finite().nullable()
});

const postSchema = z.object({
  /** Each catch with when it happened (device clock, ms) and how long its visitor had been on screen (ms). */
  catches: z.array(catchSchema).max(MAX_CATCHES_PER_BATCH).optional(),
  /** The device's clock when it sent the batch, to line its times up with the server's. */
  sentAt: z.number().finite().optional(),
  /** `navigator.webdriver` on the web: the browser is driven by automation. */
  automation: z.boolean().optional(),
  /** The device's local counts from before the board (once per person per year, capped). Treats come over as gingerbread. */
  carryOver: z.object({ gifts: z.number().finite(), treats: z.number().finite() }).optional()
});

/** Far more than one person's devices send (one batch every few seconds). */
const POSTS_PER_MINUTE = 30;

/**
 * The Christmas leaderboard, the same shape as GET /api/thanksgiving: the rows, which is the
 * viewer's, their points, and the contest (its close, then its winner once revealed). While the
 * board is dark everyone but the super admin gets no rows (`hidden`), only their own points.
 * Execs also get the review list while the board is public. `viewerCounts` is the viewer's own
 * catches by kind (always, even while dark), for the goodies' "12 presents" counters.
 */
export async function GET() {
  try {
    const userId = await requireUserId();
    const user = await syncUserProfile(userId);
    const access = await getPlatformAccess(user.email);
    const admin = mayGrantExtensions(access.role);
    const now = new Date();
    const contest = (await getHolidayContests()).christmas;
    await settleChristmasContest(now);
    const [board, result, viewerCounts] = await Promise.all([
      loadSeasonBoard(CHRISTMAS_GAME, now),
      loadChristmasContest(now),
      loadSeasonCounts(CHRISTMAS_GAME, userId, now)
    ]);
    const hidden = !seesChristmasBoard(now, access.role, contest);
    return okUnmapped({
      ...board,
      ...(hidden ? { rows: [], disqualified: [] } : {}),
      hidden,
      viewerId: userId,
      viewerTotal: viewerPoints(board, userId),
      viewerCounts,
      contest: {
        closesAt: contest.closesAt.toISOString(),
        prizeDays: contest.prizeDays,
        phase: christmasPhase(now, contest),
        result
      },
      review: admin && !hidden ? await loadChristmasReviewRows(now) : null
    });
  } catch (error) {
    return handleRouteError(error);
  }
}

/**
 * A device's batch of catches, judged and logged one by one (src/lib/thanksgiving-guard.ts with
 * the Christmas limits), and/or the counts it kept before the board (`carryOver`). Only in season
 * (Pacific, a day of slack). Credited to whoever is really signed in, never a viewed-as account.
 * Answers the viewer's points (`total`) and their catches by kind (`counts`) afterwards.
 */
export async function POST(request: Request) {
  try {
    const userId = await requireRealUserId();
    const rate = limitByKey(getRequestKey(request, `christmas:${userId}`), { max: POSTS_PER_MINUTE, windowMs: 60_000 });
    if (!rate.allowed) throw new Error("TOO_MANY_REQUESTS");
    const parsed = postSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new Error("That catch couldn't be counted.");
    const now = new Date();
    if (!acceptsChristmasCatches(now)) throw new Error("Christmas isn't on right now, so catches don't count.");
    const { catches, sentAt, automation, carryOver } = parsed.data;
    // Lock in the contest before anything after its close is counted.
    await settleChristmasContest(now);
    if (carryOver) await carryOverSeason(CHRISTMAS_GAME, userId, christmasCarryOverKinds(carryOver), now);
    const recorded = catches?.length
      ? await recordSeasonCatches(CHRISTMAS_GAME, userId, { catches, sentAt: sentAt ?? Date.now(), automation: automation === true }, now)
      : { accepted: 0, rejected: 0 };
    const counts = await loadSeasonCounts(CHRISTMAS_GAME, userId, now);
    return okUnmapped({ ...recorded, total: seasonTotal(CHRISTMAS_GAME, { ...counts, bonus: 0 }), counts });
  } catch (error) {
    return handleRouteError(error);
  }
}
