"use client";

import { useState, type AnimationEvent } from "react";

/**
 * Keeps something on screen until its closing animation ends. Spread `motion` on the element that
 * animates by `data-state`; render nothing (or hide it) once `gone`.
 */
export function useExit(open: boolean) {
  const [gone, setGone] = useState(!open);
  if (open && gone) setGone(false);
  return {
    gone: !open && gone,
    motion: {
      "data-state": open ? "open" : "closed",
      inert: !open,
      onAnimationEnd: (event: AnimationEvent<HTMLElement>) => {
        if (!open && event.target === event.currentTarget) setGone(true);
      }
    }
  } as const;
}
