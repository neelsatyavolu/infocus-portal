"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown, Search } from "lucide-react";
import { BrandWordmark } from "@/components/brand-wordmark";
import { isNavItemActive, NAV_ICONS } from "@/components/shell/nav-items";
import { NavCornerDot } from "@/components/shell/nav-signal";
import { CountBadge } from "@/components/kit/status-tag";
import { PREFETCH_PAGE_ON_HOVER } from "@/components/shell/nav-link-prefetch";
import { useWarmPages } from "@/components/shell/use-warm-pages";
import { MoreMenu, type PortalNavigation } from "@/components/shell/more-menu";
import type { SidebarNavItem } from "@/src/lib/sidebar-nav";
import { useGlide } from "@/components/kit/motion";
import { Kbd } from "@/components/kit/kbd";
import type { AppBreadcrumb } from "@/src/lib/app-breadcrumbs";
import { cn } from "@/src/lib/utils";
import { ShellBreadcrumbs, showsBreadcrumbTrail } from "@/components/shell/shell-breadcrumbs";
import type { ShellLinkClick } from "@/components/shell/use-shell-link";

const SQUARE_BUTTON =
  "grid h-10 w-10 shrink-0 place-items-center rounded-md text-foreground transition-colors hover:bg-well focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const TAB = "flex h-9 shrink-0 items-center gap-2 rounded-md px-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring xl:px-3.5";
const INACTIVE = "text-muted-foreground hover:bg-well hover:text-foreground";

const TAB_GAP_PX = 4;

function TabContent({ tab, active, navigation }: { tab: SidebarNavItem; active: boolean; navigation: PortalNavigation }) {
  const Icon = NAV_ICONS[tab.id];
  const signal = navigation.signals[tab.id];
  return (
    <>
      <Icon className="size-[17px]" aria-hidden />
      {tab.label}
      {signal?.count ? (
        <CountBadge count={signal.count} tone="brand" srLabel={signal.label} />
      ) : signal ? (
        <>
          {!active && <NavCornerDot signal={signal} />}
          <span className="sr-only">{signal.label}</span>
        </>
      ) : null}
    </>
  );
}

/** How many of `widths` fit in `available`, leaving room for More when some don't. */
export function fittingTabCount(widths: number[], moreWidth: number, available: number) {
  const total = (count: number) =>
    widths.slice(0, count).reduce((sum, width) => sum + width + TAB_GAP_PX, 0);
  if (total(widths.length) <= available) return widths.length;
  let count = widths.length - 1;
  while (count > 0 && total(count) + moreWidth > available) count -= 1;
  return count;
}

/**
 * The main tabs, then as many of the overflow tabs as the bar has room for; the rest stay under
 * More. A hidden row of every candidate is measured, so the count follows the bar's width.
 */
function MainTabs({ navigation }: { navigation: PortalNavigation }) {
  const { pathname, onMeetHost } = navigation;
  const candidates = [...navigation.tabs, ...(navigation.overflowTabs ?? [])];
  const [count, setCount] = useState(navigation.tabs.length);
  const barRef = useGlide<HTMLElement>();
  const measureRef = useRef<HTMLDivElement>(null);
  const candidateKey = candidates.map((tab) => tab.id).join(" ");

  useLayoutEffect(() => {
    const bar = barRef.current;
    const measure = measureRef.current;
    if (!bar || !measure) return;
    const update = () => {
      const items = Array.from(measure.children) as HTMLElement[];
      const more = items.pop();
      const fit = fittingTabCount(items.map((item) => item.offsetWidth), more?.offsetWidth ?? 0, bar.clientWidth);
      setCount(fit);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(bar);
    return () => observer.disconnect();
  }, [candidateKey, barRef]);

  const visible = candidates.slice(0, count);
  // None below 1024px, where this bar is hidden and has no width; the phone bar fetches its own.
  useWarmPages(visible.map((tab) => tab.href), pathname);
  return (
    <nav ref={barRef} aria-label="Main tabs" className="glide relative mx-3 hidden min-w-0 flex-1 items-center justify-center gap-1 lg:flex">
      {visible.map((tab) => {
        const active = isNavItemActive(tab, pathname, onMeetHost);
        return (
          <Link
            key={tab.id}
            href={tab.href as never}
            {...PREFETCH_PAGE_ON_HOVER}
            aria-current={active ? "page" : undefined}
            data-on={active ? "" : undefined}
            className={cn(TAB, active ? "text-foreground" : INACTIVE)}
          >
            <TabContent tab={tab} active={active} navigation={navigation} />
          </Link>
        );
      })}
      <MoreMenu key={pathname} navigation={{ ...navigation, tabs: visible }} className={cn(TAB, INACTIVE)} />
      {/* Clipped: the full row is wider than the bar and would otherwise let the page scroll sideways. */}
      <div aria-hidden className="pointer-events-none invisible absolute! inset-0 overflow-hidden">
        <div ref={measureRef} className="flex w-max">
          {candidates.map((tab) => (
            <span key={tab.id} className={cn(TAB, INACTIVE)}>
              <TabContent tab={tab} active={false} navigation={navigation} />
            </span>
          ))}
          <span className={cn(TAB, INACTIVE)}>More<ChevronDown className="size-4" /></span>
        </div>
      </div>
    </nav>
  );
}

export function AppTopBar({
  navigation,
  crumbs,
  onLinkClick,
  pending,
  showSearch,
  onSearch,
  hasSectionTabs,
  wide,
  account,
  notice
}: {
  navigation: PortalNavigation;
  crumbs: AppBreadcrumb[];
  onLinkClick: ShellLinkClick;
  /** A shell link navigation is in flight (draws the progress line). */
  pending: boolean;
  showSearch: boolean;
  onSearch: () => void;
  /** Section tabs in the page take the place of a breadcrumb trail. */
  hasSectionTabs?: boolean;
  /** Wide pages use the full width, so the bar's edges line up with theirs. */
  wide?: boolean;
  account: ReactNode;
  /** A full-width strip under the bar (the Thanksgiving contest countdown). */
  notice?: ReactNode;
}) {
  const context = !hasSectionTabs && showsBreadcrumbTrail(crumbs) ? (
    <ShellBreadcrumbs crumbs={crumbs} onLinkClick={onLinkClick} />
  ) : null;
  return (
    <>
      <header className="sticky top-0 z-40 bg-background pt-[env(safe-area-inset-top)]">
        <div className="px-4 md:px-6">
          <div className={cn("mx-auto flex h-14 w-full min-w-0 items-center gap-2 md:gap-3 lg:h-16", !wide && "max-w-[80rem]")}>
            <Link
              href="/dashboard"
              aria-label="InFocus Portal home"
              className="flex h-10 shrink-0 items-center rounded-md focus-visible:ring-2 focus-visible:ring-ring"
            >
              <BrandWordmark width={124} height={34} className="h-auto w-[124px]" priority />
            </Link>
            {navigation.tabs.length ? <MainTabs navigation={navigation} /> : (
              <Link href="/settings" className={cn(TAB, INACTIVE, "ml-auto")}>Settings</Link>
            )}
            <div className={cn("flex shrink-0 items-center gap-1 md:gap-2", navigation.tabs.length > 0 && "ml-auto lg:ml-0")}>
              {showSearch ? (
                <button
                  type="button"
                  onClick={onSearch}
                  aria-label="Search pages"
                  aria-keyshortcuts="Meta+K Control+K"
                  className={cn(SQUARE_BUTTON, "md:flex md:w-auto md:gap-2 md:px-2 md:text-muted-foreground")}
                >
                  <Search className="h-4 w-4 shrink-0" aria-hidden />
                  <Kbd className="hidden md:inline-flex">⌘K</Kbd>
                </button>
              ) : null}
              {account}
            </div>
          </div>
        </div>
        {notice}
        {pending ? (
          <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 overflow-hidden">
            <span className="block h-full w-1/3 bg-accent motion-safe:animate-[loading-bar_1s_ease-in-out_infinite]" />
          </span>
        ) : null}
      </header>
      {context && (
        <div className="px-4 md:px-6">
          <div className={cn("mx-auto -mb-3 flex min-w-0 items-center pt-5 [&>nav]:min-h-10", !wide && "max-w-[80rem]")}>
            {context}
          </div>
        </div>
      )}
    </>
  );
}
