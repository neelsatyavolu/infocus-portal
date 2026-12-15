import { getRealSessionUser, getSessionUser } from "@/src/lib/auth";
import { fail } from "@/src/lib/http";
import { getPlatformRoleForEmail } from "@/src/lib/platform-admin";
import { canOpenWrapped, wrappedHeadlines } from "@/src/lib/wrapped";
import { renderWrappedCard } from "@/src/server/wrapped-card";
import { loadWrapped } from "@/src/server/wrapped-page";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The signed-in member's Wrapped card as a 1080×1920 story picture. `?download=1` saves it as a file. */
export async function GET(request: Request) {
  try {
    const [real, viewer] = await Promise.all([getRealSessionUser(), getSessionUser()]);
    if (!real || !viewer) return fail("Sign in to see your Wrapped.", 401);
    if (!canOpenWrapped(await getPlatformRoleForEmail(real.email))) return fail("Wrapped isn't out yet.", 403);
    const data = await loadWrapped(viewer.userId);
    if (!data) return fail("Couldn't find your Wrapped.", 404);
    const download = new URL(request.url).searchParams.get("download") === "1";
    return await renderWrappedCard(
      { firstName: data.firstName, archetype: data.archetype.name, headlines: wrappedHeadlines(data.track, data), asOf: data.asOfLabel },
      "story",
      {
        // Same URL for everyone: never let a browser hand one student's card to the next.
        "Cache-Control": "no-store",
        ...(download ? { "Content-Disposition": 'attachment; filename="infocus-wrapped.png"' } : {})
      }
    );
  } catch (error) {
    console.error("[wrapped] story image failed", error);
    return fail("Couldn't make your image. Try again in a minute.", 500);
  }
}
