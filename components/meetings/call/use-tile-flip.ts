"use client";

import { useCallback, useRef } from "react";
import { canAnimate, SPRING, SPRING_MS } from "@/components/kit/motion";

type Box = { left: number; top: number; width: number; height: number };

/** Smaller moves than this are layout rounding. */
const MIN_MOVE_PX = 2;

function moved(a: Box, b: Box) {
  return (
    Math.abs(a.left - b.left) > MIN_MOVE_PX ||
    Math.abs(a.top - b.top) > MIN_MOVE_PX ||
    Math.abs(a.width - b.width) > MIN_MOVE_PX ||
    Math.abs(a.height - b.height) > MIN_MOVE_PX
  );
}

/**
 * Boxes marked `data-flip="<id>"` inside the returned ref glide from where they were to where the new layout
 * puts them (someone joins, a panel opens, the layout changes), even if the element itself was
 * remounted. Call the second value from a layout effect after anything that moves them.
 * Resizing the window follows the pointer instead of animating.
 */
export function useTileFlip<T extends HTMLElement>(selector = "[data-flip]") {
  const root = useRef<T>(null);
  const last = useRef(new Map<string, Box>());
  const running = useRef(new Map<string, Animation>());
  const windowSize = useRef("");

  const run = useCallback(() => {
    if (!root.current) return;
    const size = `${window.innerWidth}x${window.innerHeight}`;
    const resized = size !== windowSize.current;
    windowSize.current = size;
    const animate = canAnimate();
    const before = last.current;
    const next = new Map<string, Box>();

    for (const el of root.current.querySelectorAll<HTMLElement>(selector)) {
      const id = el.dataset.flip as string;
      const rect = el.getBoundingClientRect();
      if (!rect.width) continue;
      // Take a running move back out, to compare layouts and to start again from what's on screen.
      const active = running.current.get(id)?.playState === "running";
      const matrix = active ? new DOMMatrixReadOnly(getComputedStyle(el).transform) : new DOMMatrixReadOnly();
      const box: Box = {
        left: rect.left - matrix.e,
        top: rect.top - matrix.f,
        width: rect.width / matrix.a,
        height: rect.height / matrix.d
      };
      next.set(id, box);
      const was = before.get(id);

      if (!animate || resized) {
        running.current.get(id)?.cancel();
        continue;
      }
      if (!was) {
        // Panels slide in on their own; tiles that join pop in.
        if (before.size > 0 && !el.dataset.state) {
          el.animate([{ opacity: 0, scale: 0.95 }, { opacity: 1, offset: 0.35 }, { opacity: 1, scale: 1 }], { duration: SPRING_MS, easing: SPRING });
        }
        continue;
      }
      if (!moved(was, box)) continue;
      const from: Box = {
        left: was.left + matrix.e,
        top: was.top + matrix.f,
        width: was.width * matrix.a,
        height: was.height * matrix.d
      };
      running.current.get(id)?.cancel();
      running.current.set(
        id,
        el.animate(
          [
            {
              transformOrigin: "0 0",
              transform: `translate(${from.left - box.left}px, ${from.top - box.top}px) scale(${from.width / box.width}, ${from.height / box.height})`
            },
            { transformOrigin: "0 0", transform: "translate(0px, 0px) scale(1, 1)" }
          ],
          { duration: SPRING_MS, easing: SPRING }
        )
      );
    }
    last.current = next;
  }, [selector]);
  return [root, run] as const;
}
