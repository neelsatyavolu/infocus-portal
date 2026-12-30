"use client";

import { useEffect, useState } from "react";

/** Travel before it counts as scrolling, so a resting finger doesn't make it flicker. */
const THRESHOLD_PX = 12;

/** True while the reader is moving down the page; scrolling up, or reaching the top, brings it back. */
export function useScrollAway() {
  const [away, setAway] = useState(false);
  useEffect(() => {
    let last = 0;
    const onScroll = (event: Event) => {
      const target = event.target;
      // The page scrolls on the document (phones) or in the shell's own scroller (desktop).
      const scroller = target === document ? document.scrollingElement : target;
      if (!(scroller instanceof Element) || !scroller.contains(document.getElementById("main"))) return;
      const top = scroller.scrollTop;
      if (top > THRESHOLD_PX && Math.abs(top - last) < THRESHOLD_PX) return;
      setAway(top > last && top > THRESHOLD_PX);
      last = top;
    };
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => document.removeEventListener("scroll", onScroll, { capture: true });
  }, []);
  return away;
}
