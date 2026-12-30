"use client";

import { useEffect, useState } from "react";
import { SPRING_MS } from "@/components/kit/motion";
import type { RequestView } from "./request-view";

export type ListRow = { view: RequestView; phase: "entering" | "in" | "leaving" };

function idOf(row: ListRow) {
  return row.view.entry.id;
}

/**
 * The new rows, with the ones that just left kept in their old place (after the row that was
 * above them) and the new ones marked `entering`.
 */
export function mergeRows(previous: ListRow[], shown: RequestView[]): ListRow[] {
  const phases = new Map(previous.map((row) => [idOf(row), row.phase]));
  const ids = new Set(shown.map((view) => view.entry.id));
  return previous.reduce<ListRow[]>(
    (rows, row, index) => {
      if (ids.has(idOf(row))) return rows;
      const above = index === 0 ? -1 : rows.findIndex((other) => idOf(other) === idOf(previous[index - 1]));
      return [...rows.slice(0, above + 1), { ...row, phase: "leaving" }, ...rows.slice(above + 1)];
    },
    shown.map((view) => ({ view, phase: (phases.get(view.entry.id) ?? "entering") === "entering" ? "entering" : "in" }))
  );
}

/**
 * The rows to draw. When a decision or a refresh changes the list, a request that leaves stays
 * for a moment so it can fold away, and one that arrives unfolds. A filter the viewer picks
 * (`pickCount` goes up) swaps the rows at once.
 */
export function useMovingRows(shown: RequestView[], pickCount: number): ListRow[] {
  const settled = () => shown.map((view): ListRow => ({ view, phase: "in" }));
  const [state, setState] = useState(() => ({ shown, pickCount, rows: settled() }));
  if (state.shown !== shown || state.pickCount !== pickCount) {
    setState({ shown, pickCount, rows: state.pickCount === pickCount ? mergeRows(state.rows, shown) : settled() });
  }
  const { rows } = state;

  useEffect(() => {
    if (!rows.some((row) => row.phase === "entering")) return;
    const frame = requestAnimationFrame(() =>
      setState((current) => ({
        ...current,
        rows: current.rows.map((row) => (row.phase === "entering" ? { ...row, phase: "in" } : row))
      }))
    );
    return () => cancelAnimationFrame(frame);
  }, [rows]);

  useEffect(() => {
    if (!rows.some((row) => row.phase === "leaving")) return;
    const timer = setTimeout(
      () => setState((current) => ({ ...current, rows: current.rows.filter((row) => row.phase !== "leaving") })),
      SPRING_MS + 80
    );
    return () => clearTimeout(timer);
  }, [rows]);

  return rows;
}
