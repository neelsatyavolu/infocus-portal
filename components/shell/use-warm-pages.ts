"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Fetches the person's own tabs ahead of a click, so switching shows the page itself. Without it a
 * click shows the loading outline, and React then holds the page back for 300 ms however fast the
 * server is. Hover already did this for a mouse; phones have no hover.
 *
 * One page at a time while the browser is idle, and again only when the person uses the page after
 * a copy has run out (`staleTimes.static` in next.config.ts), so an open tab nobody uses costs nothing.
 */

/** Just under `staleTimes.static` (60 s). */
export const WARM_FOR_MS = 55_000;
const START_DELAY_MS = 600;
const BETWEEN_PAGES_MS = 250;
/** After a save, wait for saves to stop: grading autosaves often, and each one drops every page. */
const AFTER_SAVE_MS = 5_000;
const USE_EVENTS = ["pointermove", "pointerdown", "keydown", "scroll"] as const;

/** `router.prefetch`'s options: typedRoutes' generated type leaves them out. */
type PrefetchPage = (href: string, options: { kind: "full"; onInvalidate: () => void }) => void;
type Connection = { saveData?: boolean; effectiveType?: string };

export function savesData(connection: Connection | undefined) {
  return Boolean(connection?.saveData) || /(^|-)2g$/.test(connection?.effectiveType ?? "");
}

export function pagesToWarm(hrefs: string[], pathname: string, warmedAt: ReadonlyMap<string, number>, now: number) {
  return hrefs.filter((href) => {
    if (!href.startsWith("/") || href.split("?")[0] === pathname) return false;
    const at = warmedAt.get(href);
    return at === undefined || now - at >= WARM_FOR_MS;
  });
}

/** Lives as long as the document, like the client cache it describes. */
const warmedAt = new Map<string, number>();

export function useWarmPages(hrefs: string[], pathname: string) {
  const router = useRouter();
  const key = hrefs.join(" ");

  useEffect(() => {
    // `next dev` never keeps prefetched pages.
    if (process.env.NODE_ENV !== "production" || !key) return;
    if (savesData((navigator as Navigator & { connection?: Connection }).connection)) return;
    let timer: number | null = null;
    let idle: number | null = null;
    let stopped = false;

    const warmNext = () => {
      timer = null;
      idle = null;
      if (stopped || document.visibilityState !== "visible") return;
      const [href] = pagesToWarm(key.split(" "), pathname, warmedAt, Date.now());
      if (!href) return;
      const startedAt = Date.now();
      warmedAt.set(href, startedAt);
      (router.prefetch as unknown as PrefetchPage)(href, {
        kind: "full",
        // A save dropped the cached pages (use-router-cache-purge.ts).
        onInvalidate: () => {
          // Next may report an old copy after a newer one was fetched.
          if (warmedAt.get(href) === startedAt) warmedAt.delete(href);
          if (stopped) return;
          if (timer !== null) window.clearTimeout(timer);
          timer = null;
          schedule(AFTER_SAVE_MS);
        }
      });
      schedule(BETWEEN_PAGES_MS);
    };
    const schedule = (delay: number) => {
      timer ??= window.setTimeout(() => {
        if ("requestIdleCallback" in window) idle = window.requestIdleCallback(warmNext, { timeout: 1_000 });
        else warmNext();
      }, delay);
    };
    const onUse = () => {
      if (pagesToWarm(key.split(" "), pathname, warmedAt, Date.now()).length > 0) schedule(BETWEEN_PAGES_MS);
    };

    schedule(START_DELAY_MS);
    for (const event of USE_EVENTS) window.addEventListener(event, onUse, { passive: true, capture: true });
    return () => {
      stopped = true;
      if (timer !== null) window.clearTimeout(timer);
      if (idle !== null) window.cancelIdleCallback(idle);
      for (const event of USE_EVENTS) window.removeEventListener(event, onUse, { capture: true });
    };
  }, [key, pathname, router]);
}
