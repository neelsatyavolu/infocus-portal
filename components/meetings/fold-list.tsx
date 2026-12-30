"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Reveal, SPRING_MS, useCascade } from "@/components/kit/motion";

/**
 * The last value that wasn't empty, so something that is closing keeps its content until it's gone.
 * Pass a stable value (state or a prop), not one built during render. */
export function useLast<T>(value: T | null | undefined): T | null {
  const [last, setLast] = useState<T | null>(value ?? null);
  if (value !== null && value !== undefined && value !== last) setLast(value);
  return value ?? last;
}

type Row<T> = { key: string; item: T; index: number; state: "new" | "on" | "leaving" };

function mergeRows<T>(rows: ReadonlyArray<Row<T>>, items: readonly T[], keyOf: (item: T) => string): Row<T>[] {
  const before = new Map(rows.map((row) => [row.key, row]));
  const next = items.map((item, index): Row<T> => {
    const key = keyOf(item);
    return { key, item, index, state: before.has(key) ? "on" : "new" };
  });
  const kept = new Set(next.map((row) => row.key));
  // A removed row stays after the row it followed while it folds away.
  return rows.reduce<Row<T>[]>((list, row, at) => {
    if (kept.has(row.key)) return list;
    const after = at === 0 ? -1 : list.findIndex((other) => other.key === rows[at - 1].key);
    return [...list.slice(0, after + 1), { ...row, state: "leaving" as const }, ...list.slice(after + 1)];
  }, next);
}

/**
 * A list whose rows unfold when added and fold away when removed. The rows it starts with are
 * plain, or come in one after another with `cascade`.
 */
export function FoldList<T>({
  items,
  keyOf,
  children,
  as: List = "ul",
  cascade = false,
  className,
  rowClassName,
  "aria-label": ariaLabel
}: {
  items: readonly T[];
  keyOf: (item: T) => string;
  children: (item: T, index: number) => ReactNode;
  as?: "ul" | "ol";
  cascade?: boolean;
  className?: string;
  /** On the box inside each row's fold; row spacing goes here so it folds too. */
  rowClassName?: string;
  "aria-label"?: string;
}) {
  const [rows, setRows] = useState<Row<T>[]>(() => items.map((item, index) => ({ key: keyOf(item), item, index, state: "on" })));
  const [seen, setSeen] = useState(items);
  if (items !== seen) {
    setSeen(items);
    setRows(mergeRows(rows, items, keyOf));
  }
  const listRef = useCascade<HTMLUListElement & HTMLOListElement>("first");
  const adding = rows.some((row) => row.state === "new");
  const leaving = rows.some((row) => row.state === "leaving");

  useEffect(() => {
    if (!adding) return;
    // Two frames: the closed row has to be painted before it can open.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setRows((prev) => prev.map((row) => (row.state === "new" ? { ...row, state: "on" } : row))));
    });
    return () => cancelAnimationFrame(frame);
  }, [adding]);

  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => setRows((prev) => prev.filter((row) => row.state !== "leaving")), SPRING_MS + 40);
    return () => clearTimeout(timer);
  }, [leaving]);

  return (
    <List
      ref={cascade ? listRef : undefined}
      aria-label={ariaLabel}
      className={className}
    >
      {rows.map((row) => (
        <li key={row.key}>
          <Reveal open={row.state === "on"} className={rowClassName}>
            {children(row.item, row.index)}
          </Reveal>
        </li>
      ))}
    </List>
  );
}
