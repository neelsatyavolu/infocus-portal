"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { canAnimate, SPRING, SPRING_MS } from "@/components/kit/motion";

/** Left-to-right order of the main sections, so a page can arrive from the side it is on. */
const ORDER = ["/dashboard", "/package-progress", "/groups", "/brainstorming", "/a-roll", "/initial-cut", "/final-cut", "/show-roles", "/editing", "/publishing-queue", "/master-calendar", "/announcements", "/coverage", "/grades", "/grade-editor", "/meetings", "/members", "/settings", "/admin"];

const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

let lastPath: string | null = null;

function place(path: string) {
  const index = ORDER.findIndex((prefix) => path === prefix || path.startsWith(`${prefix}/`));
  return index < 0 ? ORDER.length : index;
}

/**
 * A page swap (the template remounts per navigation): from lg it slides in a few pixels from its
 * side. Below lg it only fades, because pages there have fixed bottom bars and a moving ancestor
 * would carry them along.
 */
export function PageSlide({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  useBrowserLayoutEffect(() => {
    const from = lastPath;
    lastPath = pathname;
    if (from === null || from === pathname || !canAnimate()) return;
    if (!window.matchMedia("(min-width: 1024px)").matches) {
      ref.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: "ease" });
      return;
    }
    const distance = place(pathname) >= place(from) ? 20 : -20;
    ref.current?.animate(
      [{ opacity: 0, translate: `${distance}px 0` }, { opacity: 1, offset: 0.4 }, { opacity: 1, translate: "0 0" }],
      { duration: SPRING_MS, easing: SPRING }
    );
  }, [pathname]);
  return <div ref={ref}>{children}</div>;
}
