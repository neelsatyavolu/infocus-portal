"use client";

import { useCallback, useState } from "react";
import { canAnimate, SPRING_MS } from "@/components/kit/motion";
import type { RosterEntry } from "./roster-list";

type Snapshot = { entries: RosterEntry[]; keys: string; totalCount: number; view: string; loading: boolean };

const SETTLE = "cubic-bezier(0.22, 1, 0.36, 1)";

/** A new row rises into place. */
export function animateArrival(row: HTMLLIElement | null) {
  if (!row || !canAnimate()) return;
  row.animate([{ opacity: 0, translate: "0 8px" }, { opacity: 1, translate: "0 0" }], { duration: SPRING_MS, easing: SETTLE });
}

/**
 * Which row was just deleted or moved away (so the list can fold it instead of dropping it) and
 * which was just added. Only a change of one row in the same view counts: filters, cycle switches
 * and refreshes swap the list as they are.
 */
export function useRowChange({ entries, totalCount, loading, view }: Omit<Snapshot, "keys">) {
  const keys = entries.map((entry) => entry.key).join("|");
  const [seen, setSeen] = useState<Snapshot>({ entries, keys, totalCount, view, loading });
  const [leaving, setLeaving] = useState<{ entry: RosterEntry; position: number } | null>(null);
  const [arrivedKey, setArrivedKey] = useState<string | null>(null);

  if (seen.keys !== keys || seen.totalCount !== totalCount || seen.view !== view || seen.loading !== loading) {
    const sameView = seen.view === view && !loading && !seen.loading;
    const gone = seen.entries.filter((entry) => !entries.some((next) => next.key === entry.key));
    const added = entries.filter((entry) => !seen.entries.some((before) => before.key === entry.key));
    const left = sameView && totalCount === seen.totalCount - 1 && gone.length === 1 && added.length === 0;
    setLeaving(left ? { entry: gone[0], position: seen.entries.indexOf(gone[0]) } : null);
    if (sameView && totalCount === seen.totalCount + 1 && added.length === 1) setArrivedKey(added[0].key);
    setSeen({ entries, keys, totalCount, view, loading });
  } else if (seen.entries.some((entry, index) => entry.row !== entries[index].row)) {
    // The same rows with newer values: a row that leaves later shows what it last said.
    setSeen({ ...seen, entries });
  }

  /** Folds the leaving row, then lets go of it. */
  const foldAway = useCallback((row: HTMLLIElement | null) => {
    if (!row) return;
    const clear = () => setLeaving(null);
    if (!canAnimate()) {
      clear();
      return;
    }
    const height = `${row.offsetHeight}px`;
    const { paddingTop, paddingBottom } = getComputedStyle(row);
    const animation = row.animate(
      [
        { height, paddingTop, paddingBottom, opacity: 1, overflow: "hidden" },
        { height: "0px", paddingTop: "0px", paddingBottom: "0px", opacity: 0, overflow: "hidden" }
      ],
      { duration: SPRING_MS, easing: SETTLE, fill: "forwards" }
    );
    animation.onfinish = clear;
    return () => animation.cancel();
  }, []);

  return { leaving, arrivedKey, foldAway };
}
