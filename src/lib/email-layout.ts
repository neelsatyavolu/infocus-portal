import { mainAppOrigin } from "@/src/lib/hosts";

// Email clients can't load CSS variables, so these are the light theme's literal values (DESIGN.md §12).
const INK = "#0F110F";
const PAGE = "#F4F6F4";
const CARD = "#FFFFFF";
const WELL = "#EDF0EE";
const LINE = "#E1E6E2";
const TEXT_2 = "#4B524D";
const MUTED = "#5A615C";
const GREEN = "#0B6E3E";
const ON_INK = "#ECEFEA"; // Soft White on the Ink button (never pure #FFFFFF)
const FONT = "Lexend, 'Helvetica Neue', Arial, sans-serif";

export const EMAIL_BRAND = {
  /** Titles, body text and the button fill. */
  ink: INK,
  page: PAGE,
  card: CARD,
  /** A quiet box inside the card. */
  well: WELL,
  line: LINE,
  /** Supporting text. */
  text2: TEXT_2,
  /** Captions and the footer. */
  muted: MUTED,
  /** Links only. */
  green: GREEN,
  onInk: ON_INK,
  font: FONT
} as const;

export function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function settingsUrl() {
  return `${mainAppOrigin()}/settings`;
}

export function brandAssetUrl(path: string) {
  const origin = mainAppOrigin().replace(/\/+$/, "");
  return `${origin}${path.startsWith("/") ? path : `/${path}`}`;
}

export function renderBrandedEmail(input: {
  heading: string;
  /** A sign-in code, drawn large in a well above the text. The first paragraph says it too, and shows only in the plain-text version. */
  code?: string;
  paragraphs?: string[];
  extraHtml?: string;
  ctaLabel: string;
  ctaUrl: string;
  preview?: string;
}): { html: string; text: string } {
  const heading = escapeHtml(input.heading);
  const paragraphs = (input.paragraphs ?? []).map((paragraph) => escapeHtml(paragraph));
  const preview = escapeHtml((input.preview ?? input.paragraphs?.[0] ?? input.heading).slice(0, 140));
  const ctaLabel = escapeHtml(input.ctaLabel);
  const ctaUrl = input.ctaUrl;
  const manageUrl = settingsUrl();
  const wordmarkUrl = brandAssetUrl("/favicon/infocus-wordmark-light.png");
  const extraHtml = input.extraHtml ?? "";
  const codeHtml = input.code
    ? `<p style="margin:4px 0 20px;padding:18px 20px;background:${WELL};border-radius:8px;font-family:'Geist Mono',Menlo,Consolas,monospace;font-size:30px;line-height:1.2;font-weight:500;letter-spacing:0.12em;color:${INK};">${escapeHtml(input.code)}</p>`
    : "";

  const paragraphHtml = paragraphs
    .filter((_, index) => !input.code || index > 0)
    .map(
      (paragraph) =>
        `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:${INK};overflow-wrap:anywhere;">${paragraph}</p>`
    )
    .join("");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="color-scheme" content="light" />
  <title>${heading}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link href="https://fonts.googleapis.com/css2?family=Lexend:wght@400;500;600&display=swap" rel="stylesheet" />
</head>
<body style="margin:0;padding:0;background:${PAGE};">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${PAGE};">${preview}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${PAGE};">
    <tr>
      <td align="center" style="padding:32px 16px 40px;">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;">
          <tr>
            <td style="padding:0 0 20px;">
              <img src="${wordmarkUrl}" width="124" alt="InFocus" style="display:block;width:124px;height:auto;border:0;" />
            </td>
          </tr>
          <tr>
            <td style="padding:32px;background:${CARD};border-radius:14px;font-family:${FONT};color:${INK};">
              <h1 style="margin:0 0 12px;font-size:24px;line-height:1.25;font-weight:600;letter-spacing:-0.02em;color:${INK};">${heading}</h1>
              ${codeHtml}${paragraphHtml}
              ${extraHtml}
              <table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0 0;">
                <tr>
                  <td style="background:${INK};border-radius:8px;">
                    <a href="${ctaUrl}" style="display:inline-block;padding:12px 20px;font-family:${FONT};font-size:15px;line-height:20px;font-weight:500;color:${ON_INK};text-decoration:none;">${ctaLabel}</a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:20px 0 0;font-family:${FONT};font-size:13px;line-height:1.5;color:${MUTED};">
              InFocus Portal · <a href="${manageUrl}" style="color:${GREEN};text-decoration:underline;">Notification settings</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const textParts = [
    input.heading,
    "",
    ...(input.paragraphs ?? []),
    "",
    `${input.ctaLabel}: ${ctaUrl}`,
    "",
    `Notification settings: ${manageUrl}`
  ];

  return { html, text: textParts.join("\n") };
}
