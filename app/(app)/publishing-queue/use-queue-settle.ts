"use client";

import { useLayoutEffect, useRef, type RefObject } from "react";
import { canAnimate, SPRING, SPRING_MS } from "@/components/kit/motion";

type Point = { x: number; y: number };

/** Every show and package in the list, by element id, measured from the list's own corner. */
function measure(list: HTMLElement): Map<string, Point> {
  const origin = list.getBoundingClientRect();
  return new Map(
    [...list.querySelectorAll<HTMLElement>("[data-settle]")].map((element) => {
      const box = element.getBoundingClientRect();
      return [element.id, { x: box.left - origin.left, y: box.top - origin.top }];
    })
  );
}

function delta(from: Point | undefined, to: Point | undefined): Point {
  return from && to ? { x: from.x - to.x, y: from.y - to.y } : { x: 0, y: 0 };
}

/**
 * When the queue changes, packages and shows glide from where they were to where they are, and a
 * dropped package starts from where the pointer let go. `capture` runs just before a change.
 */
export function useQueueSettle(listRef: RefObject<HTMLElement | null>, order: string) {
  const before = useRef<Map<string, Point> | null>(null);
  const running = useRef<Animation[]>([]);

  function capture(dropped?: { id: string; left: number; top: number }) {
    const list = listRef.current;
    if (!list) return;
    const points = measure(list);
    if (dropped) {
      const origin = list.getBoundingClientRect();
      points.set(dropped.id, { x: dropped.left - origin.left, y: dropped.top - origin.top });
    }
    before.current = points;
  }

  useLayoutEffect(() => {
    const list = listRef.current;
    const from = before.current;
    before.current = null;
    if (!list || !from || !canAnimate()) return;
    // `from` already includes a move that was still running; stop it so `to` is the real new place.
    running.current.forEach((animation) => animation.cancel());
    running.current = [];
    // Read every place before starting any movement, so no measurement sees a moving row.
    const to = measure(list);
    for (const element of list.querySelectorAll<HTMLElement>("[data-settle]")) {
      const show = element.parentElement?.closest<HTMLElement>("[data-settle]");
      const own = delta(from.get(element.id), to.get(element.id));
      // A package rides along with its show, so only its own part of the trip is added.
      const shared = show ? delta(from.get(show.id), to.get(show.id)) : { x: 0, y: 0 };
      const x = from.has(element.id) ? own.x - shared.x : 0;
      const y = from.has(element.id) ? own.y - shared.y : 0;
      if (Math.abs(x) < 1 && Math.abs(y) < 1) continue;
      running.current.push(
        element.animate([{ translate: `${x}px ${y}px` }, { translate: "0px 0px" }], { duration: SPRING_MS, easing: SPRING })
      );
      // Above the shows it passes over.
      show?.animate([{ zIndex: 1 }, { zIndex: 1 }], { duration: SPRING_MS });
    }
  }, [listRef, order]);

  return capture;
}
