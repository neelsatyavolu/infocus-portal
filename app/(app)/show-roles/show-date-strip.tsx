"use client";

import { useEffect, useRef, type MouseEvent } from "react";
import { useGlide } from "@/components/kit/motion";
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
 * and share keep it), and one highlight glides to it.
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
  const stripRef = useGlide<HTMLOListElement>();
  const activeRef = useRef<HTMLAnchorElement>(null);
  const activeDate = items.find((item) => item.active)?.date;

  useEffect(() => {
    const strip = stripRef.current;
    const active = activeRef.current;
    if (strip && active && !fullyVisible(strip, active)) centerInStrip(strip, active);
  }, [activeDate, stripRef]);

  return (
    <nav
      aria-label="Upcoming shows"
      inert={disabled}
      aria-busy={disabled || undefined}
      className={cn("min-w-0 transition-opacity", disabled && "opacity-60")}
    >
      <ol
        ref={stripRef}
        className="glide relative grid snap-x snap-mandatory scroll-px-1.5 auto-cols-[minmax(8.25rem,1fr)] grid-flow-col gap-0.5 overflow-x-auto rounded-xl bg-card p-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map((item) => (
          <li key={item.date} data-on={item.active ? "" : undefined} className="min-w-0 snap-start rounded-lg">
            <a
              ref={item.active ? activeRef : undefined}
              href={hrefFor(item.date)}
              title={item.secondary}
              aria-current={item.active ? "page" : undefined}
              onClick={(event) => selectShow(event, item, hrefFor(item.date))}
              className={cn(
                "flex min-w-0 flex-col rounded-lg px-2.5 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2",
                !item.active && "hover:bg-well"
              )}
            >
              <span className="mb-1 truncate text-[15px] font-medium leading-snug">{item.primary}</span>
              {item.secondary.split(" · ").map((line) => (
                <span key={line} className={cn("truncate text-[13px] leading-snug", item.active ? "text-subtle" : "text-muted-foreground")}>
                  {line}
                </span>
              ))}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
