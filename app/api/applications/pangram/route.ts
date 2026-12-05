import { handleRouteError } from "@/src/lib/api-errors";
import { ok } from "@/src/lib/http";
import { requireManager } from "@/src/server/applications/access";
import { clearPangramLogin, pangramStatus, savePangramLogin } from "@/src/server/applications/ai-detection";
import { pangramLoginSchema } from "@/src/server/applications/pangram";

/** The saved Pangram login for the AI-writing check: whether one is saved, and its email. */
export async function GET() {
  try {
    await requireManager();
    return ok(await pangramStatus());
  } catch (error) {
    return handleRouteError(error);
  }
}

/** Save (or replace) the login. Pangram signs it in once first, so a typo is caught here. */
export async function PUT(request: Request) {
  try {
    const viewer = await requireManager();
    const login = pangramLoginSchema.parse(await request.json());
    const saved = await savePangramLogin(viewer, login);
    return ok({ connected: saved.connected, email: saved.email });
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE() {
  try {
    await requireManager();
    await clearPangramLogin();
    return ok({ connected: false, email: null });
  } catch (error) {
    return handleRouteError(error);
  }
}
