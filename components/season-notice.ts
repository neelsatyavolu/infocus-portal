import { useEffect, useRef, useState } from "react";

/** A season's welcome and its leaderboard pop-up can follow each other, so the page must stay clear this long. */
const CLEAR_MS = 2_500;
const CHECK_MS = 250;
const SETTLE_MS = 600;

/**
 * Runs `show` once no dialog has been open for a moment, so a season's notice never covers one.
 * Returns the cancel.
 */
export function whenNoDialog(show: () => void): () => void {
  let clearSince = Date.now();
  const id = window.setInterval(() => {
    if (document.querySelector("[role='dialog'], [role='alertdialog']")) {
      clearSince = Date.now();
    } else if (Date.now() - clearSince >= CLEAR_MS) {
      window.clearInterval(id);
      show();
    }
  }, CHECK_MS);
  return () => window.clearInterval(id);
}

/** A notice shown once per browser per `value` (if storage works), held until no dialog is open. */
export function noticeOnce(key: string, value: string, show: () => void): (() => void) | undefined {
  try {
    if (window.localStorage.getItem(key) === value) return undefined;
  } catch {
    return undefined;
  }
  return whenNoDialog(() => {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      return;
    }
    show();
  });
}

/**
 * Runs `run` once the page has loaded and settled. A dialog marks the page behind it aria-hidden,
 * and React reports a mismatch when it finds those marks on parts it hasn't hydrated yet, so a
 * dialog that opens by itself waits for this. Returns the cancel.
 */
export function whenPageReady(run: () => void): () => void {
  let timer = 0;
  let idle = 0;
  const onLoaded = () => {
    timer = window.setTimeout(() => {
      // Safari has no idle callback.
      if (typeof window.requestIdleCallback === "function") idle = window.requestIdleCallback(run, { timeout: SETTLE_MS });
      else run();
    }, SETTLE_MS);
  };
  if (document.readyState === "complete") onLoaded();
  else window.addEventListener("load", onLoaded, { once: true });
  return () => {
    window.removeEventListener("load", onLoaded);
    window.clearTimeout(timer);
    if (idle) window.cancelIdleCallback(idle);
  };
}

/** Whether a season's welcome shows: once the page is ready, if this browser still needs it. */
export function useWelcomeOpen(needed: () => boolean) {
  const [open, setOpen] = useState(false);
  const needsIt = useRef(needed);

  useEffect(() => (needsIt.current() ? whenPageReady(() => setOpen(true)) : undefined), []);

  return [open, setOpen] as const;
}
