import { ImageResponse } from "next/og";
import type { WrappedHeadline } from "@/src/lib/wrapped";
import { loadThumbnailFonts } from "@/src/server/live-thumbnail";

/**
 * The Wrapped share card, drawn with next/og: the same picture for the link preview (1200×630) and the
 * story image people save (1080×1920). Only first name, type and headline numbers: no topics,
 * comments or grades. DESIGN.md colors, Lexend words, flat fields and the viewfinder corners.
 */

const INK = "#0F110F";
const GREEN = "#0B6E3E";
const GREEN_ON_DARK = "#2BB36E";
const SOFT_WHITE = "#ECEFEA";
const MIST = "#DCE2DE";
const RED = "#EE3A2A";

export type WrappedCardInput = { firstName: string; archetype: string; headlines: WrappedHeadline[]; asOf: string };
export type WrappedCardFormat = "wide" | "story";

export const WRAPPED_CARD_SIZES = { wide: { width: 1200, height: 630 }, story: { width: 1080, height: 1920 } } as const;

function Corners({ size, inset, color }: { size: number; inset: number; color: string }) {
  const line = 6;
  const corner = (v: "top" | "bottom", h: "left" | "right") => ({
    position: "absolute" as const,
    display: "flex",
    width: size,
    height: size,
    [v]: inset,
    [h]: inset,
    [`border${v === "top" ? "Top" : "Bottom"}`]: `${line}px solid ${color}`,
    [`border${h === "left" ? "Left" : "Right"}`]: `${line}px solid ${color}`
  });
  // One absolute layer over the panel, so the corners never join the stats' flow.
  return (
    <div style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%", display: "flex" }}>
      <div style={corner("top", "left")} />
      <div style={corner("top", "right")} />
      <div style={corner("bottom", "left")} />
      <div style={corner("bottom", "right")} />
    </div>
  );
}

function Stat({ h, scale }: { h: WrappedHeadline; scale: number }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", width: "50%", paddingRight: 16 * scale, marginBottom: 34 * scale }}>
      <div style={{ display: "flex", color: MIST, fontSize: 22 * scale, fontWeight: 500, letterSpacing: "0.11em" }}>{h.label.toUpperCase()}</div>
      <div style={{ display: "flex", color: SOFT_WHITE, fontSize: (h.value.length > 6 ? 40 : 56) * scale, fontWeight: 600, marginTop: 4 * scale }}>
        {h.value}
      </div>
    </div>
  );
}

function Wide({ card }: { card: WrappedCardInput }) {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", background: INK, fontFamily: "Lexend", position: "relative" }}>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 560, padding: "64px 0 56px 72px" }}>
        <div style={{ display: "flex", alignItems: "center" }}>
          <div style={{ display: "flex", width: 18, height: 18, borderRadius: 9, background: RED, marginRight: 16 }} />
          <div style={{ display: "flex", color: GREEN_ON_DARK, fontSize: 26, fontWeight: 500, letterSpacing: "0.18em" }}>INFOCUS WRAPPED</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", color: SOFT_WHITE, fontSize: 92, fontWeight: 600, letterSpacing: "-0.03em", lineHeight: 1 }}>{card.firstName}</div>
          <div style={{ display: "flex", color: MIST, fontSize: 44, fontWeight: 500, marginTop: 18 }}>{card.archetype}</div>
        </div>
        <div style={{ display: "flex", color: MIST, fontSize: 22 }}>Semester 1 · as of {card.asOf}</div>
      </div>
      <div style={{ display: "flex", flex: 1, background: GREEN, position: "relative", padding: "84px 64px 40px 72px", flexWrap: "wrap", alignContent: "center" }}>
        <Corners size={54} inset={28} color={SOFT_WHITE} />
        {card.headlines.slice(0, 6).map((h) => (
          <Stat key={h.label} h={h} scale={0.82} />
        ))}
      </div>
    </div>
  );
}

function Story({ card }: { card: WrappedCardInput }) {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: INK, fontFamily: "Lexend", position: "relative" }}>
      <div style={{ display: "flex", flexDirection: "column", padding: "140px 96px 72px" }}>
        <div style={{ display: "flex", alignItems: "center" }}>
          <div style={{ display: "flex", width: 24, height: 24, borderRadius: 12, background: RED, marginRight: 20 }} />
          <div style={{ display: "flex", color: GREEN_ON_DARK, fontSize: 34, fontWeight: 500, letterSpacing: "0.18em" }}>INFOCUS WRAPPED</div>
        </div>
        <div style={{ display: "flex", color: SOFT_WHITE, fontSize: 170, fontWeight: 600, letterSpacing: "-0.04em", lineHeight: 1, marginTop: 150 }}>{card.firstName}</div>
        <div style={{ display: "flex", color: MIST, fontSize: 64, fontWeight: 500, marginTop: 28 }}>{card.archetype}</div>
      </div>
      <div style={{ display: "flex", flex: 1, background: GREEN, position: "relative", padding: "100px 96px", flexWrap: "wrap", alignContent: "center" }}>
        <Corners size={80} inset={44} color={SOFT_WHITE} />
        {card.headlines.slice(0, 6).map((h) => (
          <Stat key={h.label} h={h} scale={1.55} />
        ))}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", padding: "40px 96px 70px", color: MIST, fontSize: 30 }}>
        <div style={{ display: "flex" }}>Semester 1 · as of {card.asOf}</div>
        <div style={{ display: "flex", color: GREEN_ON_DARK, fontWeight: 600, letterSpacing: "0.06em" }}>infocusportal.com</div>
      </div>
    </div>
  );
}

export async function renderWrappedCard(card: WrappedCardInput, format: WrappedCardFormat, headers?: Record<string, string>) {
  const fonts = await loadThumbnailFonts().catch(() => []);
  return new ImageResponse(format === "story" ? <Story card={card} /> : <Wide card={card} />, {
    ...WRAPPED_CARD_SIZES[format],
    fonts: fonts.length ? fonts : undefined,
    headers
  });
}
