import { z } from "zod";
import { handleRouteError } from "@/src/lib/api-errors";
import { acceptsHalloweenCatches, HALLOWEEN_GAME, HALLOWEEN_KINDS, halloweenCarryOverKinds } from "@/src/lib/halloween-board";
import { okUnmapped } from "@/src/lib/http";
import { getRequestKey, limitByKey } from "@/src/lib/rate-limit";
import { MAX_CATCHES_PER_BATCH } from "@/src/lib/thanksgiving-guard";
import { requireRealUserId } from "@/src/server/native-push-devices";
import { carryOverSeason, loadSeasonCounts, recordSeasonCatches } from "@/src/server/seasonal-scores";

const catchSchema = z.object({
  kind: z.enum(HALLOWEEN_KINDS),
  at: z.number().finite(),
  age: z.number().finite().nullable()
});

const postSchema = z.object({
  catches: z.array(catchSchema).max(MAX_CATCHES_PER_BATCH).optional(),
  sentAt: z.number().finite().optional(),
  automation: z.boolean().optional(),
  /** The device's local counts from before the server kept them (once per person per year, capped). */
  carryOver: z.object({ smashed: z.number().finite(), candy: z.number().finite() }).optional()
});

const POSTS_PER_MINUTE = 30;

/** The real signed-in person's Halloween counts this year (src/lib/halloween-board.ts). No leaderboard. */
export async function GET() {
  try {
    const userId = await requireRealUserId();
    const now = new Date();
    const counts = await loadSeasonCounts(HALLOWEEN_GAME, userId, now);
    return okUnmapped({ year: HALLOWEEN_GAME.yearOf(now), pumpkins: counts.pumpkins, candy: counts.candy });
  } catch (error) {
    return handleRouteError(error);
  }
}

/**
 * A device's batch of pumpkins and candy, judged by the same cheat checks as the leaderboards, and/or
 * its counts from before (`carryOver`). Only while Halloween is in season (Pacific, a day of slack).
 * Answers the person's totals afterwards.
 */
export async function POST(request: Request) {
  try {
    const userId = await requireRealUserId();
    const rate = limitByKey(getRequestKey(request, `halloween:${userId}`), { max: POSTS_PER_MINUTE, windowMs: 60_000 });
    if (!rate.allowed) throw new Error("TOO_MANY_REQUESTS");
    const parsed = postSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new Error("That catch couldn't be counted.");
    const now = new Date();
    if (!acceptsHalloweenCatches(now)) throw new Error("Halloween is over for this year, so catches don't count.");
    const { catches, sentAt, automation, carryOver } = parsed.data;
    if (carryOver) await carryOverSeason(HALLOWEEN_GAME, userId, halloweenCarryOverKinds(carryOver), now);
    const recorded = catches?.length
      ? await recordSeasonCatches(HALLOWEEN_GAME, userId, { catches, sentAt: sentAt ?? Date.now(), automation: automation === true }, now)
      : { accepted: 0, rejected: 0 };
    const counts = await loadSeasonCounts(HALLOWEEN_GAME, userId, now);
    return okUnmapped({ ...recorded, year: HALLOWEEN_GAME.yearOf(now), pumpkins: counts.pumpkins, candy: counts.candy });
  } catch (error) {
    return handleRouteError(error);
  }
}
