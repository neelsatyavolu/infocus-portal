import { requireUserId, syncUserProfile } from "@/src/lib/auth";
import { getPlatformAccess } from "@/src/lib/platform-admin";

/** Anyone who can add people may search the school directory; only real platform admins connect it. */
export async function requireAccountManager() {
  const userId = await requireUserId();
  const user = await syncUserProfile(userId);
  const access = await getPlatformAccess(user.email);
  if (!access.canManageAccounts) throw new Error("FORBIDDEN");
  return access;
}
