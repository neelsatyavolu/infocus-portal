/**
 * Until this moment, signed-in users without a producer platform role are redirected to
 * /maintenance. The Portal reopens by itself when it passes. To reopen early, set a past date.
 */
export const HUB_REOPENS_AT = new Date("2027-01-07T09:00:00-08:00");

export function isHubClosed(now: Date = new Date()) {
  return now.getTime() < HUB_REOPENS_AT.getTime();
}

export const HUB_MAINTENANCE_ETA = HUB_REOPENS_AT.toLocaleString("en-US", {
  timeZone: "America/Los_Angeles",
  weekday: "long",
  month: "long",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit"
});

export const HUB_CLOSED_PATH = "/maintenance";

export const HUB_MAINTENANCE_TITLE = "The InFocus Portal is temporarily closed";

export const HUB_MAINTENANCE_BODY =
  "The Producer Team is revising the Class Rules and Course Guide for this semester, and the Portal is being updated to reflect the new guidelines. Thank you for your patience during this closure.";

/**
 * What closed APIs answer with. The iPhone app shows these words as sent and checks again at
 * `reopensAt`, so closing, rewording or reopening never needs an app release.
 */
export const HUB_CLOSED_NOTICE = {
  code: "PORTAL_CLOSED",
  title: HUB_MAINTENANCE_TITLE,
  message: HUB_MAINTENANCE_BODY,
  reopensAt: HUB_REOPENS_AT.toISOString(),
  reopensLabel: HUB_MAINTENANCE_ETA
} as const;

/** The redirect assertPortalOpen() throws, as seen by an API route's catch. */
export function isHubClosedRedirect(error: Error) {
  const digest = "digest" in error ? String(error.digest) : "";
  return digest.startsWith("NEXT_REDIRECT;") && digest.includes(`;${HUB_CLOSED_PATH};`);
}
