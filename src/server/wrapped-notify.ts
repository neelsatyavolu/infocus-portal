import { mainAppOrigin } from "@/src/lib/hosts";
import { sendNativePushToUserIds } from "@/src/lib/native-push";
import { prisma } from "@/src/lib/prisma";
import { isWrappedReleased, WRAPPED_PATH } from "@/src/lib/wrapped";
import { sendPushToUserIds } from "@/src/server/push-notify";

const PAYLOAD = {
  title: "Your InFocus Wrapped is here",
  body: "Your semester in packages, shows and holiday leaderboards. Tap to watch."
};

/**
 * 12 PM Pacific, Dec 15: one push to every Portal account (browser push and the iPhone/Mac apps).
 * Does nothing outside the Wrapped window, so the yearly cron can't fire it by mistake.
 */
export async function sendWrappedLaunchNotifications(channel: "web" | "native", now: Date = new Date()) {
  // A few minutes' slack, in case the cron fires a moment before noon.
  if (!isWrappedReleased(new Date(now.getTime() + 5 * 60_000))) return { skipped: true as const, sent: 0, failed: 0 };
  const users = await prisma.user.findMany({ where: { email: { not: null } }, select: { id: true } });
  const ids = users.map((user) => user.id);
  const url = `${mainAppOrigin().replace(/\/+$/, "")}${WRAPPED_PATH}`;
  const result =
    channel === "web"
      ? await sendPushToUserIds(ids, { ...PAYLOAD, url })
      : await sendNativePushToUserIds(ids, { ...PAYLOAD, url, threadId: "wrapped" });
  return { skipped: false as const, ...result };
}
