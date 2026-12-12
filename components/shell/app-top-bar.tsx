"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Search } from "lucide-react";
import { BrandWordmark } from "@/components/brand-wordmark";
import { isNavItemActive, NAV_ICONS } from "@/components/shell/nav-items";
import { NavCornerDot } from "@/components/shell/nav-signal";
import { CountBadge } from "@/components/kit/status-tag";
import { PREFETCH_PAGE_ON_HOVER } from "@/components/shell/nav-link-prefetch";
import { MoreMenu, type PortalNavigation } from "@/components/shell/more-menu";
import { Kbd } from "@/components/kit/kbd";
import type { AppBreadcrumb } from "@/src/lib/app-breadcrumbs";
import { cn } from "@/src/lib/utils";
import { ShellBreadcrumbs, showsBreadcrumbTrail } from "@/components/shell/shell-breadcrumbs";
import type { ShellLinkClick } from "@/components/shell/use-shell-link";

const SQUARE_BUTTON =
  "grid h-10 w-10 shrink-0 place-items-center rounded-md text-foreground transition-colors hover:bg-[var(--ink-3)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const TAB = "flex h-10 shrink-0 items-center gap-2 rounded-md px-2 text-sm font-medium focus-visible:ring-2 focus-visible:ring-ring xl:px-4";
const INACTIVE = "text-muted-foreground hover:bg-[var(--ink-3)] hover:text-foreground";

function MainTabs({ navigation }: { navigation: PortalNavigation }) {
  const { tabs, pathname, onMeetHost, signals } = navigation;
  return (
    <nav aria-label="Main tabs" className="mx-auto hidden min-w-0 items-center gap-1 lg:flex">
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
            className={cn(TAB, active ? "bg-primary text-primary-foreground" : INACTIVE)}
          >
            <Icon className="size-[17px]" aria-hidden />
            {tab.label}
            {signal?.count ? (
              <CountBadge count={signal.count} tone={active ? "onBrand" : "brand"} srLabel={signal.label} />
            ) : signal ? (
              <>
                {!active && <NavCornerDot signal={signal} />}
                <span className="sr-only">{signal.label}</span>
              </>
            ) : null}
          </Link>
        );
      })}
      <MoreMenu key={pathname} navigation={navigation} className={cn(TAB, INACTIVE)} />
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
  account: ReactNode;
  /** A full-width strip under the bar (the Thanksgiving contest countdown). */
  notice?: ReactNode;
}) {
  const context = !hasSectionTabs && showsBreadcrumbTrail(crumbs) ? (
    <ShellBreadcrumbs crumbs={crumbs} onLinkClick={onLinkClick} />
  ) : null;
  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border bg-card pt-[env(safe-area-inset-top)]">
        <div className="px-4 md:px-6">
          <div className="mx-auto flex h-14 w-full max-w-[80rem] min-w-0 items-center gap-2 md:gap-3 lg:h-[72px]">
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
          <span aria-hidden className="pointer-events-none absolute inset-x-0 -bottom-px h-0.5 overflow-hidden">
            <span className="block h-full w-1/3 bg-[var(--brand-green)] motion-safe:animate-[loading-bar_1s_ease-in-out_infinite]" />
          </span>
        ) : null}
      </header>
      {context && (
        <div className="px-4 md:px-6">
          <div className="mx-auto -mb-3 flex min-w-0 items-center pt-5 [&>nav]:min-h-10">
            {context}
          </div>
        </div>
      )}
    </>
  );
}
