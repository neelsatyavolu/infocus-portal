import type { PlatformRole } from "@prisma/client";
import { isAppReviewEmail } from "@/src/lib/app-review";
import { hasPlatformRole, normalizeEmail } from "@/src/lib/platform-admin";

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
