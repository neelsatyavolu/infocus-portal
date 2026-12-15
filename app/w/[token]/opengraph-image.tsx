import { renderWrappedCard, WRAPPED_CARD_SIZES } from "@/src/server/wrapped-card";
import { loadSharedWrapped } from "@/src/server/wrapped-share";

/** The link preview for a shared Wrapped (iMessage, Instagram, Slack…): the share card, 1200×630. */

export const runtime = "nodejs";
export const alt = "InFocus Wrapped";
export const size = WRAPPED_CARD_SIZES.wide;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const card = (await loadSharedWrapped(token).catch(() => null)) ?? {
    firstName: "InFocus",
    archetype: "Wrapped",
    headlines: [],
    asOf: "Semester 1"
  };
  // Crawlers re-fetch previews; let the edge keep each one for a day.
  return renderWrappedCard(card, "wide", { "Cache-Control": "public, max-age=86400, s-maxage=86400" });
}
