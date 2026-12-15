import { cache } from "react";
import { canOpenWrapped, WRAPPED_CLOSES_AT, wrappedHeadlines } from "@/src/lib/wrapped";
import type { WrappedCardInput } from "@/src/server/wrapped-card";
import { loadWrapped, loadWrappedOwner } from "@/src/server/wrapped-page";
import { verifyWrappedShareToken } from "@/src/server/wrapped-share-token";

/**
 * What a shared Wrapped link may show anyone, signed in or not: first name, type and headline numbers.
 * Null when the token is bad, Wrapped is closed, or it isn't out yet (only the super admin's own link
 * works before release).
 */
export const loadSharedWrapped = cache(async (token: string): Promise<WrappedCardInput | null> => {
  const userId = verifyWrappedShareToken(token);
  if (!userId) return null;
  const now = new Date();
  if (now >= WRAPPED_CLOSES_AT) return null;
  const owner = await loadWrappedOwner(userId);
  if (!owner || !canOpenWrapped(owner.role, now)) return null;
  const data = await loadWrapped(userId);
  if (!data) return null;
  return { firstName: data.firstName, archetype: data.archetype.name, headlines: wrappedHeadlines(data.track, data), asOf: data.asOfLabel };
});
