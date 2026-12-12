import Link from "next/link";
import { ExternalLink } from "lucide-react";
import type { NavSignal, SidebarNavItem } from "@/src/lib/sidebar-nav";
import { cn } from "@/src/lib/utils";
import { NAV_ICONS } from "@/components/shell/nav-items";
import { PREFETCH_PAGE_ON_HOVER } from "@/components/shell/nav-link-prefetch";
import { NavStatusSlot } from "@/components/shell/nav-signal";

/** One role-checked destination, shared by the section shortcuts and the More menu. */
export function SidebarNavLink({ item, active, signal }: {
  item: SidebarNavItem;
  active: boolean;
  signal?: NavSignal;
}) {
  const Icon = NAV_ICONS[item.id];
  const props = {
    "aria-current": active ? "page" as const : undefined,
    className: cn(
      "flex min-h-10 w-full items-center gap-2 rounded-md px-2 py-2 text-[13px] font-medium leading-snug transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
      active ? "bg-primary text-primary-foreground" : "text-[var(--ink-text)] hover:bg-[var(--ink-3)] hover:text-foreground"
    )
  };
  const content = (
    <>
      <Icon className="size-4 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1 break-words">{item.label}</span>
      {item.external && <ExternalLink className="size-3 shrink-0" aria-hidden />}
      {item.newTab && <span className="sr-only"> (opens in a new tab)</span>}
      {signal && <NavStatusSlot signal={signal} active={active} />}
    </>
  );

  return item.external ? (
    <a href={item.href} {...props} {...(item.newTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
      {content}
    </a>
  ) : (
    <Link href={item.href as never} {...PREFETCH_PAGE_ON_HOVER} {...props}>{content}</Link>
  );
}
