"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { canAnimate, FOLD_MS, Reveal, SPRING, SPRING_MS } from "@/components/kit/motion";

type Row<T> = { id: string; item: T; leaving: boolean };

/** The new list with rows that just left still in their old place. */
function mergeRows<T>(rows: Row<T>[], items: T[], rowKey: (item: T) => string): Row<T>[] {
  const ids = new Set(items.map(rowKey));
  const next: Row<T>[] = items.map((item) => ({ id: rowKey(item), item, leaving: false }));
  rows.forEach((row, index) => {
    if (ids.has(row.id)) return;
    const before = rows.slice(0, index).reverse().find((candidate) => next.some((entry) => entry.id === candidate.id));
    next.splice(before ? next.findIndex((entry) => entry.id === before.id) + 1 : 0, 0, { ...row, leaving: true });
  });
  return next;
}

function MotionRow({ enter, leaving, onGone, children }: { enter: boolean; leaving: boolean; onGone: () => void; children: ReactNode }) {
  const ref = useRef<HTMLLIElement>(null);
  const [enterOnMount] = useState(enter);
  const gone = useRef(onGone);
  useLayoutEffect(() => {
    gone.current = onGone;
  });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !enterOnMount || !canAnimate()) return;
    const into = el.animate([{ height: "0px", opacity: 0 }, { opacity: 1, offset: 0.35 }, { height: `${el.offsetHeight}px`, opacity: 1 }], { duration: SPRING_MS, easing: SPRING });
    return () => into.cancel();
  }, [enterOnMount]);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !leaving) return;
    if (!canAnimate()) {
      gone.current();
      return;
    }
    const out = el.animate([{ height: `${el.offsetHeight}px`, opacity: 1 }, { height: "0px", opacity: 0 }], { duration: FOLD_MS, easing: "ease-out", fill: "forwards" });
    out.onfinish = () => gone.current();
    return () => out.cancel();
  }, [leaving]);
  return (
    <li ref={ref} inert={leaving} className="overflow-hidden">
      {children}
    </li>
  );
}

/** A short list in a well whose rows unfold when added and fold away when removed; `empty` shows while there are none. */
export function MotionList<T>({
  items,
  rowKey,
  renderRow,
  label,
  empty
}: {
  items: T[];
  rowKey: (item: T) => string;
  renderRow: (item: T) => ReactNode;
  label: string;
  empty: ReactNode;
}) {
  const [rows, setRows] = useState<Row<T>[]>(() => mergeRows([], items, rowKey));
  const [seen, setSeen] = useState(items);
  const [changed, setChanged] = useState(false);
  if (items !== seen) {
    setSeen(items);
    setChanged(true);
    setRows(mergeRows(rows, items, rowKey));
  }
  return (
    <div className="rounded-lg bg-well">
      <Reveal open={items.length === 0}>{empty}</Reveal>
      {rows.length > 0 ? (
        <ul aria-label={label} className="divide-y divide-border px-4">
          {rows.map((row) => (
            <MotionRow
              key={row.id}
              enter={changed}
              leaving={row.leaving}
              onGone={() => setRows((current) => current.filter((entry) => entry.id !== row.id || !entry.leaving))}
            >
              {renderRow(row.item)}
            </MotionRow>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
