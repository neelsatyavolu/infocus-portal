"use client";

import { useEffect, useState, type KeyboardEvent } from "react";
import { ChevronDown, LayoutGrid } from "lucide-react";
import { rovingIndex } from "@/components/kit/roving";
import { SidebarCycleCard } from "@/components/shell/cycle-card";
import { isNavItemActive } from "@/components/shell/nav-items";
import { NavCornerDot, TabSignal } from "@/components/shell/nav-signal";
import { SidebarNavLink } from "@/components/shell/sidebar-nav-link";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { moreSections, moreTabSignal, type CycleCard, type NavSignal, type NavSignals, type SidebarNavItem, type SidebarNavSection } from "@/src/lib/sidebar-nav";
import { cn } from "@/src/lib/utils";

export type PortalNavigation = {
  tabs: SidebarNavItem[];
  sections: SidebarNavSection[];
  signals: NavSignals;
  cycleCard: CycleCard | null;
  pathname: string;
  onMeetHost: boolean;
};

function moveFocus(event: KeyboardEvent<HTMLElement>) {
  const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("a[href],button:not(:disabled)"))
    .filter((item) => item.getClientRects().length);
  const next = rovingIndex(items.indexOf(event.target as HTMLElement), event.key, items.map(() => false));
  if (next === null) return;
  event.preventDefault();
  items[next].focus();
}

export function MoreMenu({ navigation, phone = false, className }: {
  navigation: PortalNavigation;
  phone?: boolean;
  className: string;
}) {
  const [open, setOpen] = useState(false);
  const { tabs, sections, signals, cycleCard, pathname, onMeetHost } = navigation;
  const groups = moreSections(sections, tabs);
  const remaining = groups.flatMap((group) => group.items);
  const { count, live } = moreTabSignal(signals, [], remaining.map((item) => item.id));
  const signal: NavSignal | undefined = count ? { label: "", dotTone: live ? "live" : "new" } : undefined;
  const current = remaining.some((item) => isNavItemActive(item, pathname, onMeetHost));

  // The phone and desktop triggers swap at this breakpoint. Never leave a detached menu open.
  useEffect(() => {
    if (!open) return;
    const desktop = window.matchMedia("(min-width: 1024px)");
    const close = () => setOpen(false);
    desktop.addEventListener("change", close);
    return () => desktop.removeEventListener("change", close);
  }, [open]);

  if (!remaining.length) return null;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              setOpen(true);
            }
          }}
          className={cn(className, (open || current) && "bg-[var(--ink-3)] text-foreground")}
        >
          {phone && <span className="relative"><LayoutGrid className="size-5" aria-hidden /><TabSignal signal={signal} /></span>}
          More
          {phone ? <span aria-hidden className="h-0.5" /> : (
            <>
              <NavCornerDot signal={signal} />
              <ChevronDown className="size-4" aria-hidden />
            </>
          )}
          {count > 0 && <span className="sr-only">, {count} {count === 1 ? "update" : "updates"}</span>}
        </button>
      </PopoverTrigger>
      <PopoverContent
        aria-label="More pages"
        align="end"
        side={phone ? "top" : "bottom"}
        sideOffset={8}
        collisionPadding={12}
        className="z-[60] w-[min(32rem,calc(100vw-1.5rem))] max-h-[min(70dvh,var(--radix-popover-content-available-height))] overscroll-contain p-2"
        onKeyDown={moveFocus}
        onClick={(event) => {
          if ((event.target as Element).closest("a")) setOpen(false);
        }}
      >
        <nav aria-label="More destinations" className="space-y-2">
          {groups.map(({ label, items }) => (
            <div key={label ?? "other"} className="border-t border-border pt-2 first:border-0 first:pt-0">
              {label && label !== "footer" && (
                <p className="px-2 py-1 text-[11px] font-medium uppercase tracking-[0.11em] text-muted-foreground">{label}</p>
              )}
              <ul className="grid grid-cols-2 gap-x-2 max-[380px]:grid-cols-1">
                {items.map((item) => (
                  <li key={item.id} className="min-w-0">
                    <SidebarNavLink item={item} active={isNavItemActive(item, pathname, onMeetHost)} signal={signals[item.id]} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        {cycleCard && <SidebarCycleCard card={cycleCard} />}
      </PopoverContent>
    </Popover>
  );
}
