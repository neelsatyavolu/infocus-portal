import { NextResponse } from "next/server";
import { handleRouteError } from "@/src/lib/api-errors";
import { createConnectState, YOUTUBE_CONNECT_STATE_TTL_MS } from "@/src/lib/youtube-credential-crypto";
import {
  adminDirectoryResultUrl,
  directoryConsentUrl,
  GOOGLE_DIRECTORY_CONNECT_COOKIE,
  GOOGLE_DIRECTORY_COOKIE_OPTIONS,
  GoogleDirectoryError
} from "@/src/server/google-directory";
import { requireRealPlatformAdmin } from "@/src/server/youtube-connect-access";
import { credentialSecret, YoutubeConnectError } from "@/src/server/youtube-credential";

/**
 * Admin → Add person → Connect school Google: off to Google's consent page. Google sends the browser back
 * to the one registered redirect (/api/admin/youtube/callback); the state's purpose routes it here.
 */
export async function GET() {
  try {
    const userId = await requireRealPlatformAdmin();
    const { state, nonce } = createConnectState(userId, credentialSecret(), Date.now(), "directory");
    const response = NextResponse.redirect(directoryConsentUrl(state));
    response.cookies.set(GOOGLE_DIRECTORY_CONNECT_COOKIE, nonce, {
      ...GOOGLE_DIRECTORY_COOKIE_OPTIONS,
      maxAge: YOUTUBE_CONNECT_STATE_TTL_MS / 1000
    });
    return response;
  } catch (error) {
    if (error instanceof GoogleDirectoryError || error instanceof YoutubeConnectError) {
      return NextResponse.redirect(adminDirectoryResultUrl(error.message));
    }
    return handleRouteError(error);
  }
}
