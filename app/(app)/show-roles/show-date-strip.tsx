"use client";

import { useEffect, useRef, type MouseEvent } from "react";
import { centerInStrip } from "@/components/kit/roving";
import { cn } from "@/src/lib/utils";
import { showHref, type StripItem } from "./show-overview";

function fullyVisible(strip: HTMLElement, child: HTMLElement) {
  return child.offsetLeft >= strip.scrollLeft && child.offsetLeft + child.offsetWidth <= strip.scrollLeft + strip.clientWidth;
}

/**
 * A plain click swaps `?date=` in place (history.replaceState, which Next keeps in sync with
 * useSearchParams), so the page shows the saved copy at once and loads the rest in the background,
 * with no server round trip. Modified clicks still open the show in a new tab or window.
 */
function selectShow(event: MouseEvent<HTMLAnchorElement>, item: StripItem, href: string) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
  event.preventDefault();
  if (!item.active) window.history.replaceState(null, "", href);
}

/**
 * The upcoming shows as equal cells: they fill the column on desktop and scroll sideways inside
 * the strip (never the page) when there isn't room. The chosen show stays in the address (reload
 * and share keep it). The active date has a solid green fill.
 * `disabled` dims it and stops switching (while a save for the open show runs). `hrefFor` is each show's
 * address (The Show's by default; Editing keeps its own page and view).
 */
export function ShowDateStrip({
  items,
  disabled = false,
  hrefFor = showHref
}: {
  items: StripItem[];
  disabled?: boolean;
  hrefFor?: (date: string) => string;
}) {
  const stripRef = useRef<HTMLOListElement>(null);
  const activeRef = useRef<HTMLAnchorElement>(null);
  const activeDate = items.find((item) => item.active)?.date;

  useEffect(() => {
    const strip = stripRef.current;
    const active = activeRef.current;
    if (strip && active && !fullyVisible(strip, active)) centerInStrip(strip, active);
  }, [activeDate]);

  return (
    <nav
      aria-label="Upcoming shows"
      inert={disabled}
      aria-busy={disabled || undefined}
      className={cn("min-w-0 transition-opacity", disabled && "opacity-60")}
    >
      <ol
        ref={stripRef}
        className="relative grid snap-x snap-mandatory auto-cols-[minmax(8rem,1fr)] grid-flow-col overflow-x-auto border border-border bg-card [scrollbar-width:thin]"
      >
        {items.map((item) => (
          <li key={item.date} className="min-w-0 snap-start border-r border-border last:border-0">
            <a
              ref={item.active ? activeRef : undefined}
              href={hrefFor(item.date)}
              aria-current={item.active ? "page" : undefined}
              onClick={(event) => selectShow(event, item, hrefFor(item.date))}
              className={cn(
                "flex h-20 min-w-0 flex-col justify-center gap-1 px-3 text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-4",
                item.active ? "bg-brand-fill text-on-brand focus-visible:outline-on-brand" : "hover:bg-[var(--ink-3)]"
              )}
            >
              <span className="text-[15px] font-semibold tracking-[-0.01em]">{item.primary}</span>
              <span className={cn("line-clamp-2 text-[13px] leading-tight", !item.active && "text-muted-foreground")}>
                {item.secondary}
              </span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
