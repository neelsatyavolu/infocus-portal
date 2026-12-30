"use client";

import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { canAnimate, SPRING, SPRING_MS } from "@/components/kit/motion";

type Spot = { x: number; y: number; width: number; height: number; leftAt: number | null };

const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
/** Longer than this between two pages and the strip is simply shown. */
const SAME_VISIT_MS = 1500;
const spots = new Map<string, Spot>();

/**
 * useGlide for a strip each page renders again (the group stage rail): the highlight starts where
 * the last page's strip with this `name` had it. Same markup: `glide` on the strip, `data-on` on
 * the current child.
 */
export function usePageGlide<T extends HTMLElement>(name: string): RefObject<T | null> {
  const ref = useRef<T>(null);
  useBrowserLayoutEffect(() => {
    const on = ref.current?.querySelector<HTMLElement>(":scope > [data-on]");
    if (!on) return;
    const before = spots.get(name);
    const spot: Spot = { x: on.offsetLeft, y: on.offsetTop, width: on.offsetWidth, height: on.offsetHeight, leftAt: null };
    spots.set(name, spot);
    const recent = before?.leftAt != null && performance.now() - before.leftAt < SAME_VISIT_MS;
    const moved = before && (before.x !== spot.x || before.y !== spot.y);
    if (before && recent && moved && before.width && spot.width && canAnimate()) {
      on.animate(
        [
          { translate: `${before.x - spot.x}px ${before.y - spot.y}px`, width: `${before.width}px`, height: `${before.height}px` },
          { translate: "0px 0px", width: `${spot.width}px`, height: `${spot.height}px` }
        ],
        { duration: SPRING_MS, easing: SPRING, pseudoElement: "::before" }
      );
    }
    return () => {
      spots.set(name, { ...spot, leftAt: performance.now() });
    };
  }, [name]);
  return ref;
}
