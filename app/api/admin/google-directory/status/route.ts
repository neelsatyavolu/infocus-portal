import { handleRouteError } from "@/src/lib/api-errors";
import { okNoStore } from "@/src/lib/http";
import { disconnectGoogleDirectory, googleDirectoryConnection } from "@/src/server/google-directory";
import { requireAccountManager } from "@/src/server/google-directory-access";
import { requireRealPlatformAdmin } from "@/src/server/youtube-connect-access";

/** Admin → Add person: whether the school directory is connected, by which account, and who may connect it. */
export async function GET() {
  try {
    const access = await requireAccountManager();
    const connection = await googleDirectoryConnection();
    return okNoStore({
      connected: Boolean(connection),
      accountEmail: connection?.accountEmail ?? null,
      canConnect: access.canManagePlatformRoles
    });
  } catch (error) {
    return handleRouteError(error);
  }
}

/** Disconnect: forget the stored school account. */
export async function DELETE() {
  try {
    await requireRealPlatformAdmin();
    await disconnectGoogleDirectory();
    return okNoStore({ connected: false });
  } catch (error) {
    return handleRouteError(error);
  }
}
