"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { canAnimate, Reveal, SPRING, SPRING_MS } from "@/components/kit/motion";
import { cn } from "@/src/lib/utils";

/** --unfold from globals.css, for the Web Animations API: a height starts and stops at rest. */
const UNFOLD = "cubic-bezier(0.4, 0, 0.2, 1)";

/** The parent's `space-y-*` or `gap-*`: it folds away too, so nothing jumps by one gap. */
const GAP = {
  0: ["", ""],
  2: ["-mt-2", "pt-2"],
  3: ["-mt-3", "pt-3"],
  4: ["-mt-4", "pt-4"],
  5: ["-mt-5", "pt-5"],
  6: ["-mt-6", "pt-6"],
  8: ["-mt-8", "pt-8"]
} as const;

/**
 * Reveal for content that only exists while it shows (an error, an editor, a row's details). It
 * unfolds when `children` arrive, keeps the last ones while it folds, then unmounts them.
 */
export function Appear({
  gap = 0,
  className,
  children
}: {
  gap?: keyof typeof GAP;
  className?: string;
  children: ReactNode;
}) {
  const show = Boolean(children);
  const [kept, setKept] = useState<ReactNode>(children);
  if (show && kept !== children) setKept(children);
  useEffect(() => {
    if (show) return;
    const timer = setTimeout(() => setKept(null), SPRING_MS);
    return () => clearTimeout(timer);
  }, [show]);
  const [outer, inner] = GAP[gap];
  return (
    <div className={cn("min-w-0", outer, className)}>
      <Reveal open={show} className={inner}>
        {show ? children : kept}
      </Reveal>
    </div>
  );
}

/** Smaller changes (a textarea growing by a line) just happen. */
const MIN_CHANGE = 28;

/**
 * Glides to its new height when its content is swapped or gains and loses parts, so what is below
 * slides. Resizing the window and a Reveal moving inside it are left alone.
 */
export function SmoothHeight({ className, children }: { className?: string; children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const box = outer.current;
    const content = inner.current;
    if (!box || !content || typeof ResizeObserver === "undefined") return;
    let last = { width: content.offsetWidth, height: content.offsetHeight };
    let running: Animation | null = null;
    // Runs after layout and before paint, so the new height never shows for a frame.
    const observer = new ResizeObserver(() => {
      const next = { width: content.offsetWidth, height: content.offsetHeight };
      const from = running ? box.offsetHeight : last.height;
      const swapped = next.width === last.width && last.height > 0 && next.height > 0;
      last = next;
      if (!swapped || Math.abs(next.height - from) < MIN_CHANGE || !canAnimate()) return;
      if (content.getAnimations({ subtree: true }).some((item) => "transitionProperty" in item && item.transitionProperty === "grid-template-rows")) return;
      running?.cancel();
      box.style.overflow = "clip";
      box.style.setProperty("overflow-clip-margin", "4px");
      const run = box.animate([{ height: `${from}px` }, { height: `${next.height}px` }], { duration: SPRING_MS, easing: UNFOLD });
      running = run;
      run.onfinish = () => {
        running = null;
        box.style.overflow = "";
        box.style.removeProperty("overflow-clip-margin");
      };
    });
    observer.observe(content);
    return () => {
      observer.disconnect();
      running?.cancel();
    };
  }, []);

  return (
    <div ref={outer} className={cn("min-w-0", className)}>
      <div ref={inner} className="flow-root">
        {children}
      </div>
    </div>
  );
}

const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Rows of a keyed list slide to their new places when one is added, removed or moved. */
export function useRowMotion<T extends HTMLElement>(): RefObject<T | null> {
  const ref = useRef<T>(null);
  const seen = useRef<{ key: string; tops: Map<Element, number> } | null>(null);
  const ids = useRef({ next: 0, of: new WeakMap<Element, number>() });
  useBrowserLayoutEffect(() => {
    const rows = ref.current ? ([...ref.current.children] as HTMLElement[]) : [];
    const { of } = ids.current;
    const key = rows.map((row) => of.get(row) ?? (of.set(row, ids.current.next), ids.current.next++)).join();
    const before = seen.current;
    const tops = new Map<Element, number>(rows.map((row) => [row, row.offsetTop]));
    // How far a move that is still running has left to go, so a second change carries on from there.
    const leftToGo = (row: HTMLElement) => parseFloat(getComputedStyle(row).translate.split(" ")[1] ?? "0") || 0;
    seen.current = { key, tops };
    if (!before || before.key === key || !before.tops.size || !canAnimate()) return;
    for (const row of rows) {
      const from = before.tops.get(row);
      if (from === undefined) row.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: "ease" });
      else if (from !== row.offsetTop)
        row.animate([{ translate: `0 ${from + leftToGo(row) - row.offsetTop}px` }, { translate: "0 0" }], { duration: SPRING_MS, easing: SPRING });
    }
  });
  return ref;
}
