"use client";

import { useEffect } from "react";
import { Info } from "lucide-react";
import { IconButton } from "@/components/kit/icon-button";
import { KeyHints } from "@/components/kit/kbd";
import { useGlide } from "@/components/kit/motion";
import { centerInStrip } from "@/components/kit/roving";
import { Skeleton } from "@/components/kit/skeleton";
import { CountBadge } from "@/components/kit/status-tag";
import { SECTION_TABS, tabItemClass } from "@/components/kit/tab-styles";
import { Button } from "@/components/ui/button";
import { cn } from "@/src/lib/utils";
import type { FilterValue } from "./request-view";

const FILTERS = [
  { value: "needs-you", label: "Needs you" },
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "denied", label: "Denied" },
  { value: "all", label: "All" }
] as const;

export function RequestToolbar({
  counts,
  filter,
  onFilterChange,
  showKeyHint,
  busy,
  howOpen,
  howId,
  onToggleHow
}: {
  counts: Record<FilterValue, number> | null;
  filter: FilterValue;
  onFilterChange: (value: FilterValue) => void;
  showKeyHint: boolean;
  busy: boolean;
  howOpen: boolean;
  howId: string;
  onToggleHow: () => void;
}) {
  const strip = useGlide<HTMLDivElement>();
  const loaded = counts !== null;
  useEffect(() => {
    centerInStrip(strip.current, strip.current?.querySelector<HTMLElement>("[data-on]") ?? null);
  }, [filter, loaded, strip]);
  const howProps = {
    "aria-expanded": howOpen,
    "aria-controls": howId,
    onClick: onToggleHow
  };
  return (
    <div
      role="group"
      aria-label="Extension request filters"
      aria-busy={busy || undefined}
      className="relative flex min-w-0 items-center gap-2"
    >
      <div
        ref={strip}
        className={cn("glide mr-auto", SECTION_TABS)}
      >
        {counts ? FILTERS.map(({ value, label }) => {
          const active = filter === value;
          const needsYou = value === "needs-you";
          if (needsYou && !active && !counts[value]) return null;
          return (
            <button
              key={value}
              type="button"
              aria-pressed={active}
              onClick={() => onFilterChange(value)}
              title={needsYou ? "Pending requests waiting on your agreement or vote" : undefined}
              data-on={active ? "" : undefined}
              className={tabItemClass(active, "section")}
            >
              {label}
              <CountBadge count={counts[value]} showZero tone={active ? "onBrand" : needsYou ? "warning" : "neutral"} />
            </button>
          );
        }) : (
          [0, 1, 2, 3].map((index) => <Skeleton key={index} className="h-10 w-24 shrink-0 rounded-md md:h-9" />)
        )}
      </div>
      <IconButton {...howProps} label="How it works" icon={Info} size="touch" className="md:hidden" />
      <Button type="button" variant="ghost" className="hidden shrink-0 md:inline-flex" {...howProps}>
        <Info aria-hidden />
        How it works
      </Button>
      {showKeyHint && (
        <KeyHints
          items={[{ keys: ["J", "K"], label: "Move between requests" }]}
          className="lg:hidden xl:flex"
        />
      )}
      {busy && (
        <span aria-hidden className="absolute inset-x-0 -bottom-1 h-0.5 overflow-hidden rounded-full bg-well">
          <span className="block h-full w-1/3 bg-accent motion-safe:animate-[loading-bar_1s_ease-in-out_infinite]" />
        </span>
      )}
    </div>
  );
}
