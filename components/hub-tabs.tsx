import Link from "next/link";
import { cn } from "@/src/lib/utils";
import { CountBadge, StatusDot, type CountBadgeTone, type StatusDotTone } from "@/components/kit/status-tag";
import { CalendarDays, CalendarRange, Clapperboard, Inbox, ListVideo, MapPinned, Megaphone, Mic2, Scale, Scissors, type LucideIcon } from "lucide-react";
import { SECTION_RAIL, tabItemClass } from "@/components/kit/tab-styles";
import type { HubTab } from "@/src/lib/sidebar-nav";

/** A hub tab plus an optional status: a count (requests waiting on you) or a "something new" dot. */
export type HubTabWithStatus = HubTab & {
  count?: number;
  /** Screen-reader meaning of the count, e.g. "3 sign-up requests waiting". */
  countLabel?: string;
  /** `brand` (default): waiting on you. `neutral` for a plain total. */
  countTone?: CountBadgeTone;
  dot?: StatusDotTone;
  dotLabel?: string;
};

const ICONS: Record<string, LucideIcon> = {
  "/show-roles": Clapperboard,
  "/editing": Scissors,
  "/publishing-queue": ListVideo,
  "/master-calendar": CalendarDays,
  "/package-cycles": CalendarRange,
  "/announcements": Megaphone,
  "/announcements/submitted": Inbox,
  "/announcements/pa": Mic2,
  "/coverage": MapPinned,
  "/coverage?tab=lean": Scale
};

export function HubTabs({ tabs }: { tabs: HubTabWithStatus[] }) {
  return (
    <nav aria-label="Section" className={cn(SECTION_RAIL, "max-xl:flex-wrap")}>
      {tabs.map((tab) => {
        const Icon = ICONS[tab.href];
        return (
          <Link
            key={tab.href}
            href={tab.href as never}
            aria-current={tab.active ? "page" : undefined}
            className={tabItemClass(tab.active, "rail")}
          >
            {Icon && <Icon className="hidden size-4 shrink-0 xl:block" aria-hidden />}
            {tab.label}
            {tab.count ? (
              <CountBadge count={tab.count} tone={tab.active ? "onBrand" : tab.countTone ?? "brand"} srLabel={tab.countLabel} />
            ) : tab.dot ? (
              <StatusDot tone={tab.dot} size={6} label={tab.dotLabel} />
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
