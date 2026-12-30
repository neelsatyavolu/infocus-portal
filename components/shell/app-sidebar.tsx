"use client";

import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";
import { ExternalLink, Search } from "lucide-react";
import { BrandWordmark } from "@/components/brand-wordmark";
import { AssistantSlot } from "@/components/assistant/assistant-slot";
import { Kbd } from "@/components/kit/kbd";
import type { PortalNavigation } from "@/components/shell/more-menu";
import { isNavItemActive, NAV_ICONS } from "@/components/shell/nav-items";
import { PREFETCH_PAGE_ON_HOVER } from "@/components/shell/nav-link-prefetch";
import { NavStatusSlot, TabSignal } from "@/components/shell/nav-signal";
import { useWarmPages } from "@/components/shell/use-warm-pages";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { NavSignal, SidebarNavItem } from "@/src/lib/sidebar-nav";
import { cn } from "@/src/lib/utils";

const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";
const ITEM = cn(
  "flex h-8 w-full items-center gap-2 rounded-md text-sm font-medium tracking-[-0.01em] transition-colors max-xl:justify-center xl:px-2",
  FOCUS
);

/** Names an icon while the sidebar is the narrow icon rail; the full sidebar already shows the words. */
function RailHint({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right" className="xl:hidden">{label}</TooltipContent>
    </Tooltip>
  );
}

function SidebarItem({ item, active, signal }: { item: SidebarNavItem; active: boolean; signal?: NavSignal }) {
  const Icon = NAV_ICONS[item.id];
  const props = {
    "aria-current": active ? ("page" as const) : undefined,
    "data-on": active ? "" : undefined,
    className: cn(ITEM, "scroll-mb-8", active ? "text-foreground" : "text-subtle hover:bg-well hover:text-foreground")
  };
  const content = (
    <>
      <span className="relative flex shrink-0">
        <Icon className="size-[17px]" aria-hidden />
        <span className="xl:hidden"><TabSignal signal={signal} /></span>
      </span>
      <span className="min-w-0 truncate max-xl:sr-only">{item.label}</span>
      {item.external ? <ExternalLink className="-ml-1 size-3 shrink-0 text-muted-foreground max-xl:hidden" aria-hidden /> : null}
      {item.newTab ? <span className="sr-only"> (opens in a new tab)</span> : null}
      {signal ? <span className="ml-auto flex max-xl:hidden"><NavStatusSlot signal={signal} /></span> : null}
    </>
  );
  return (
    <RailHint label={item.label}>
      {item.external ? (
        <a href={item.href} {...props} {...(item.newTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{content}</a>
      ) : (
        <Link href={item.href as never} {...PREFETCH_PAGE_ON_HOVER} {...props}>{content}</Link>
      )}
    </RailHint>
  );
}

/**
 * The desktop navigation (from 1024px): every page the person can open, grouped, with the logo and
 * search above and the account below. An icon rail until 1280px, then the full sidebar. The current
 * page changes shade in place (`settle`); nothing slides past the other items. It sits over the
 * holiday decorations (z 46), under dialogs.
 */
export function AppSidebar({ navigation, onSearch, account }: {
  navigation: PortalNavigation;
  /** Leave out to hide search and the assistant. */
  onSearch?: () => void;
  account: ReactNode;
}) {
  const { tabs, sections, signals, pathname, onMeetHost } = navigation;
  const list = useRef<HTMLElement>(null);
  useWarmPages(tabs.map((tab) => tab.href), pathname);

  // Short windows scroll the list (it fades out at the bottom): keep the current page's item in view.
  useEffect(() => {
    list.current?.querySelector("[data-on]")?.scrollIntoView({ block: "nearest" });
  }, [pathname]);

  const items = (group: SidebarNavItem[]) => (
    <ul className="space-y-px">
      {group.map((item) => (
        <li key={item.id} className="settle">
          <SidebarItem item={item} active={isNavItemActive(item, pathname, onMeetHost)} signal={signals[item.id]} />
        </li>
      ))}
    </ul>
  );
  const footer = sections.find((section) => section.label === "footer");

  return (
    <aside
      aria-label="Sidebar"
      className="relative z-[47] hidden h-screen w-16 shrink-0 flex-col bg-card pt-[env(safe-area-inset-top)] lg:flex xl:w-58"
    >
      <div className="flex h-16 shrink-0 items-center px-3 max-xl:justify-center xl:px-5">
        <Link href="/dashboard" aria-label="InFocus Portal home" className={cn("flex h-10 items-center rounded-md", FOCUS)}>
          <BrandWordmark width={124} height={34} className="h-auto w-10 xl:w-[124px]" priority />
        </Link>
      </div>
      {onSearch ? (
        <div className="shrink-0 px-3 pb-3">
          <RailHint label="Search (⌘K)">
            <button
              type="button"
              onClick={onSearch}
              aria-label="Search pages"
              aria-keyshortcuts="Meta+K Control+K"
              className={cn(ITEM, "bg-well text-muted-foreground hover:bg-fill hover:text-foreground h-9")}
            >
              <Search className="size-4 shrink-0" aria-hidden />
              <span className="max-xl:hidden">Search</span>
              <Kbd className="ml-auto max-xl:hidden">⌘K</Kbd>
            </button>
          </RailHint>
        </div>
      ) : null}
      <nav ref={list} aria-label="Main" className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-3 pb-6 [mask-image:linear-gradient(to_bottom,#000_calc(100%-1.5rem),transparent)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {sections.filter((section) => section !== footer).map(({ label, items: group }) => (
          <div key={label ?? "main"}>
            {label ? (
              <>
                <p className="px-2 pb-1 text-[13px] font-medium text-muted-foreground max-xl:sr-only">{label}</p>
                <span aria-hidden className="mx-2.5 mb-3 block h-px bg-border xl:hidden" />
              </>
            ) : null}
            {items(group)}
          </div>
        ))}
      </nav>
      <div className="shrink-0 space-y-1 border-t border-border p-3">
        <div className="space-y-px">
          {onSearch ? <AssistantSlot place="sidebar" /> : null}
          {footer ? items(footer.items) : null}
        </div>
        {account}
      </div>
    </aside>
  );
}
