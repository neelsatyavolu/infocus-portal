import type { PlatformRole } from "@prisma/client";
import { isAppReviewEmail } from "@/src/lib/app-review";
import { hasPlatformRole, normalizeEmail } from "@/src/lib/platform-admin";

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

export const HUB_MAINTENANCE_TITLE = "The InFocus Portal is temporarily closed";

export const HUB_MAINTENANCE_BODY =
  "The Producer Team is revising the Class Rules and Course Guide for this semester, and the Portal is being updated to reflect the new guidelines. Thank you for your patience during this closure.";

/** Emails that may use the portal during maintenance without a producer role (env, comma-separated). */
const HUB_MAINTENANCE_EMAIL_BYPASS = new Set(
  (process.env.HUB_MAINTENANCE_BYPASS_EMAILS ?? "").split(",").map(normalizeEmail).filter(Boolean)
);

/** Producers (AP+), the App Review demo account (it only sees its own sample workspace) or the email allowlist. */
export function canBypassHubMaintenance(
  role: PlatformRole | null | undefined,
  email?: string | null
) {
  if (hasPlatformRole(role ?? null, "ASSOCIATE_PRODUCER") || isAppReviewEmail(email)) {
    return true;
  }

  const normalized = normalizeEmail(email);
  return Boolean(normalized && HUB_MAINTENANCE_EMAIL_BYPASS.has(normalized));
}
