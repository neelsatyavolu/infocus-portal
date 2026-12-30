"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { canAnimate } from "@/components/kit/motion";

const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

let lastPath: string | null = null;

/**
 * A page swap (the template remounts per navigation): the page fades in with a small rise and never
 * moves sideways, so the left edge stays put. Below lg it only fades, because pages there have fixed
 * bottom bars and a moving ancestor would carry them along.
 */
export function PageEnter({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  useBrowserLayoutEffect(() => {
    const from = lastPath;
    lastPath = pathname;
    if (from === null || from === pathname || !canAnimate()) return;
    const rises = window.matchMedia("(min-width: 1024px)").matches;
    ref.current?.animate(
      rises ? [{ opacity: 0, translate: "0 6px" }, { opacity: 1, translate: "0 0" }] : [{ opacity: 0 }, { opacity: 1 }],
      { duration: rises ? 220 : 150, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
    );
  }, [pathname]);
  return <div ref={ref}>{children}</div>;
}
