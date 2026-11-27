"use client";

import { MAX_CATCHES_PER_BATCH, type CatchInput } from "@/src/lib/thanksgiving-guard";

/**
 * Sends what this browser catches in a season to its endpoint (POST /api/christmas,
 * /api/halloween), a few seconds' worth at a time, the same way Thanksgiving's harvest-tally.ts
 * does: each catch with when it happened and how long its visitor had been on screen, for the
 * server's cheat checks. Anything waiting goes out when the tab is hidden or closed; a send that
 * fails for a passing reason waits for the next one.
 *
 * It also keeps the person's synced totals (from the endpoint's GET, then each POST's answer)
 * plus whatever is still unsent, so the goodies can show the same numbers on every device
 * (useSyncExternalStore over `subscribe` / `totals`).
 */

const FLUSH_MS = 5_000;
/** Beyond this much unsent play (a long time offline), the oldest catches are dropped. */
const MAX_PENDING = 1_000;

export type SeasonTallyOptions<K extends string, C extends Record<string, number>> = {
  endpoint: string;
  kinds: readonly K[];
  /** localStorage key remembering the year this browser's old counts went over. */
  carriedKey: string;
  year: () => number;
  /** This browser's counts from before the server kept them (localStorage), or null for none. */
  readCarryOver: () => C | null;
  /** The person's counts in a GET or POST answer's `data`, or null if it has none. */
  readCounts: (data: unknown) => Record<K, number> | null;
};

export type SeasonTotals<K extends string> = Record<K, number> | null;

class SaveError extends Error {
  constructor(readonly status: number) {
    super(`Season save failed (${status})`);
  }
}

/** Worth sending again later: offline, the server busy, or too many sends at once. */
function retryable(error: unknown) {
  return !(error instanceof SaveError) || error.status >= 500 || error.status === 429;
}

export function createSeasonTally<K extends string, C extends Record<string, number>>(options: SeasonTallyOptions<K, C>) {
  let pending: CatchInput<K>[] = [];
  let inFlight: CatchInput<K>[] = [];
  let timer: number | null = null;
  let listening = false;
  let carrying: Promise<void> | null = null;
  let server: Record<K, number> | null = null;
  let snapshot: SeasonTotals<K> = null;
  const listeners = new Set<() => void>();

  function publish() {
    if (!server) {
      snapshot = null;
    } else {
      const base = server;
      const unsent = [...pending, ...inFlight];
      snapshot = Object.fromEntries(
        options.kinds.map((kind) => [kind, base[kind] + unsent.filter((entry) => entry.kind === kind).length])
      ) as Record<K, number>;
    }
    listeners.forEach((listener) => listener());
  }

  async function post(body: { catches?: CatchInput<K>[]; carryOver?: C }) {
    const response = await fetch(options.endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...body, sentAt: Date.now(), automation: navigator.webdriver === true }),
      keepalive: true
    });
    if (!response.ok) throw new SaveError(response.status);
    const json = (await response.json().catch(() => null)) as { data?: unknown } | null;
    return options.readCounts(json?.data ?? null);
  }

  async function flush() {
    if (timer !== null) {
      window.clearTimeout(timer);
      timer = null;
    }
    while (pending.length > 0 && inFlight.length === 0) {
      inFlight = pending.slice(0, MAX_CATCHES_PER_BATCH);
      pending = pending.slice(inFlight.length);
      const batch = inFlight;
      try {
        const counts = await post({ catches: batch });
        inFlight = [];
        if (counts) server = counts;
        publish();
      } catch (error) {
        inFlight = [];
        if (retryable(error)) pending = [...batch, ...pending].slice(-MAX_PENDING);
        publish();
        return;
      }
    }
  }

  function listenForLeaving() {
    if (listening) return;
    listening = true;
    window.addEventListener("pagehide", () => void flush());
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) void flush();
    });
  }

  /** Counts one clicked catch. Without `bornAt` (when its visitor appeared) it isn't sent: the server would take it for a script. */
  function tally(kind: K, bornAt: number | undefined) {
    if (bornAt === undefined) return;
    const at = Date.now();
    pending = [...pending, { kind, at, age: at - bornAt }].slice(-MAX_PENDING);
    listenForLeaving();
    if (timer === null) timer = window.setTimeout(() => void flush(), FLUSH_MS);
    publish();
  }

  async function carryOver() {
    const year = String(options.year());
    try {
      if (window.localStorage.getItem(options.carriedKey) === year) return;
    } catch {
      return;
    }
    const counts = options.readCarryOver();
    try {
      if (counts) {
        const synced = await post({ carryOver: counts });
        if (synced) server = synced;
      }
      window.localStorage.setItem(options.carriedKey, year);
    } catch {
      // Try again on the next visit.
    }
  }

  /** Once per browser each year: bring this browser's old counts over. The server takes it once per person and caps it. */
  function carryOverOnce(): Promise<void> {
    carrying ??= carryOver();
    return carrying;
  }

  /** Carries over (once), then loads the person's synced totals. */
  async function load() {
    await carryOverOnce();
    try {
      const response = await fetch(options.endpoint, { cache: "no-store" });
      if (!response.ok) return;
      const counts = options.readCounts(((await response.json()) as { data?: unknown }).data ?? null);
      if (counts) {
        server = counts;
        publish();
      }
    } catch {
      // Offline: the goodies keep showing this browser's own counts.
    }
  }

  return {
    tally,
    flush,
    carryOverOnce,
    load,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    totals: (): SeasonTotals<K> => snapshot
  };
}

/** Whole counts for `kinds` from an object, or null when any is missing. */
export function countsFrom<K extends string>(source: unknown, kinds: readonly K[]): Record<K, number> | null {
  if (!source || typeof source !== "object") return null;
  const record = source as Record<string, unknown>;
  if (!kinds.every((kind) => typeof record[kind] === "number")) return null;
  return Object.fromEntries(kinds.map((kind) => [kind, Math.max(0, Math.floor(record[kind] as number))])) as Record<K, number>;
}
