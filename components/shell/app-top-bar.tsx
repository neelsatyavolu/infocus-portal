"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Search } from "lucide-react";
import { BrandWordmark } from "@/components/brand-wordmark";
import { AssistantSlot } from "@/components/assistant/assistant-slot";
import { Kbd } from "@/components/kit/kbd";
import type { AppBreadcrumb } from "@/src/lib/app-breadcrumbs";
import { cn } from "@/src/lib/utils";
import { ShellBreadcrumbs, showsBreadcrumbTrail } from "@/components/shell/shell-breadcrumbs";
import type { ShellLinkClick } from "@/components/shell/use-shell-link";

const SQUARE_BUTTON =
  "grid h-10 w-10 shrink-0 place-items-center rounded-md text-foreground transition-colors hover:bg-well focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const TEXT_LINK = "flex h-9 shrink-0 items-center rounded-md px-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-well hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/**
 * Below 1024px: logo, search and account (the pages are in PhoneTabBar). From there the sidebar has
 * all of that, and only the progress line, the notice and the breadcrumb trail are left here.
 */
export function AppTopBar({
  hasTabs,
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
  /** Off for sample-only accounts: they get a Settings link instead of tabs. */
  hasTabs: boolean;
  crumbs: AppBreadcrumb[];
  onLinkClick: ShellLinkClick;
  /** A shell link navigation is in flight (draws the progress line). */
  pending: boolean;
  showSearch: boolean;
  onSearch: () => void;
  /** Section tabs in the page take the place of a breadcrumb trail. */
  hasSectionTabs?: boolean;
  /** Wide pages use the full width, so the trail lines up with theirs. */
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
        <div className="px-4 md:px-6 lg:hidden">
          <div className="flex h-14 w-full min-w-0 items-center gap-2 md:gap-3">
            <Link
              href="/dashboard"
              aria-label="InFocus Portal home"
              className="flex h-10 shrink-0 items-center rounded-md focus-visible:ring-2 focus-visible:ring-ring"
            >
              <BrandWordmark width={124} height={34} className="h-auto w-[124px]" priority />
            </Link>
            {hasTabs ? null : <Link href="/settings" className={cn(TEXT_LINK, "ml-auto")}>Settings</Link>}
            <div className={cn("flex shrink-0 items-center gap-1 md:gap-2", hasTabs && "ml-auto")}>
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
              {showSearch ? <AssistantSlot place="bar" /> : null}
              {account}
            </div>
          </div>
        </div>
        {pending ? (
          <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 overflow-hidden lg:bottom-auto lg:top-0">
            <span className="block h-full w-1/3 bg-accent motion-safe:animate-[loading-bar_1s_ease-in-out_infinite]" />
          </span>
        ) : null}
      </header>
      {notice}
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
