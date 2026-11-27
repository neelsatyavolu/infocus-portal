import { z } from "zod";
import { handleRouteError } from "@/src/lib/api-errors";
import { requireUserId, syncUserProfile } from "@/src/lib/auth";
import { okUnmapped } from "@/src/lib/http";
import { getPlatformAccess } from "@/src/lib/platform-admin";
import {
  christmasPrizeCycle,
  giveChristmasPrize,
  loadChristmasPrizeChoosers,
  loadChristmasPrizeOptions,
  settleChristmasContest
} from "@/src/server/christmas";
import { mayGrantExtensions } from "@/src/server/extension-requests";
import { requireRealUserId } from "@/src/server/native-push-devices";

const postSchema = z.object({ winnerId: z.string().min(1), rowId: z.string().min(1) });

async function viewer() {
  const userId = await requireUserId();
  const user = await syncUserProfile(userId);
  const access = await getPlatformAccess(user.email);
  return { userId, admin: mayGrantExtensions(access.role) };
}

/**
 * The Christmas prize still to be given (src/server/christmas.ts): the winners who pick a group
 * (just the viewer, or all of them for an exec), the prize cycle's groups to pick from, and that cycle.
 */
export async function GET() {
  try {
    const { userId, admin } = await viewer();
    await settleChristmasContest();
    const choosers = await loadChristmasPrizeChoosers(userId, admin);
    const [options, cycle] = await Promise.all([choosers.length > 0 ? loadChristmasPrizeOptions() : [], christmasPrizeCycle()]);
    return okUnmapped({ viewerId: userId, choosers, options, cycle });
  } catch (error) {
    return handleRouteError(error);
  }
}

/** A winner (or an exec for them) gives the prize to a group still working. */
export async function POST(request: Request) {
  try {
    const { admin } = await viewer();
    // Credited to whoever is really signed in, never to an account an admin is viewing as.
    const byUserId = await requireRealUserId();
    const parsed = postSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new Error("Pick a group to give the prize to.");
    return okUnmapped(await giveChristmasPrize({ ...parsed.data, byUserId, admin }));
  } catch (error) {
    return handleRouteError(error);
  }
}
