import { NextResponse } from "next/server";
import { SEASONS_PAYLOAD } from "@/src/lib/seasons";

/**
 * Public, no sign-in: the seasonal themes and their windows (src/lib/seasons.ts), for the Portal
 * iPhone app and the public InFocus app. Static, so browsers and the CDN may keep it five minutes.
 */
export function GET() {
  return NextResponse.json({ data: SEASONS_PAYLOAD }, { headers: { "Cache-Control": "public, max-age=300" } });
}
