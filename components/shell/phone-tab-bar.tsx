"use client";

import Link from "next/link";
import { MoreMenu, type PortalNavigation } from "@/components/shell/more-menu";
import { cn } from "@/src/lib/utils";
import { isNavItemActive, NAV_ICONS } from "@/components/shell/nav-items";
import { PREFETCH_PAGE_ON_HOVER } from "@/components/shell/nav-link-prefetch";
import { TabSignal } from "@/components/shell/nav-signal";

const TAB_CLASS =
  "flex h-[3.75rem] min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";

/**
 * The phone and tablet tab bar (below 1024px): the person's first four tabs plus More, which
 * opens the other pages above the button. Signals sit on each icon's corner; More carries a dot when something
 * outside the bar changed. Fixed elements elsewhere sit above it via --phone-tabbar-h.
 */
export function PhoneTabBar({ navigation }: { navigation: PortalNavigation }) {
  const { tabs, signals, pathname, onMeetHost } = navigation;
  return (
    <nav
      aria-label="Main tabs"
      className="fixed inset-x-0 bottom-0 z-40 flex border-t border-border bg-[var(--ink)] pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      {tabs.map((tab) => {
        const Icon = NAV_ICONS[tab.id];
        const active = isNavItemActive(tab, pathname, onMeetHost);
        const signal = signals[tab.id];
        return (
          <Link
            key={tab.id}
            href={tab.href as never}
            {...PREFETCH_PAGE_ON_HOVER}
            aria-current={active ? "page" : undefined}
            className={cn(TAB_CLASS, active ? "text-foreground" : "text-muted-foreground")}
          >
            <span className="relative flex">
              <Icon className="h-5 w-5" aria-hidden />
              <TabSignal signal={signal} />
            </span>
            <span className="max-w-full px-0.5 text-center leading-tight">{tab.label}</span>
            {signal ? <span className="sr-only">{signal.label}</span> : null}
            <span aria-hidden className={cn("h-0.5 w-4", active ? "bg-[var(--brand-green)]" : "bg-transparent")} />
          </Link>
        );
      })}
      <MoreMenu key={pathname} phone navigation={navigation} className={cn(TAB_CLASS, "text-muted-foreground")} />
    </nav>
  );
}
