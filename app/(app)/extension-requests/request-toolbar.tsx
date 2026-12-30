"use client";

import { useEffect } from "react";
import { Info } from "lucide-react";
import { IconButton } from "@/components/kit/icon-button";
import { KeyHints } from "@/components/kit/kbd";
import { useGlide } from "@/components/kit/motion";
import { centerInStrip } from "@/components/kit/roving";
import { Skeleton } from "@/components/kit/skeleton";
import { CountBadge } from "@/components/kit/status-tag";
import { SECTION_RAIL, tabItemClass } from "@/components/kit/tab-styles";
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

/** Producers get a status rail. Students already have their package stages on the left. */
export function RequestToolbar({
  rail,
  counts,
  filter,
  onFilterChange,
  showKeyHint,
  busy,
  howOpen,
  howId,
  onToggleHow
}: {
  rail: boolean;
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
      className={cn(
        "relative flex min-w-0 items-center gap-2",
        rail && "xl:sticky xl:top-[calc(var(--app-header-h,0px)+2rem)] xl:flex-col xl:items-stretch xl:self-start"
      )}
    >
      <div
        ref={strip}
        className={cn(
          SECTION_RAIL,
          "flex-1 xl:static xl:self-stretch",
          !rail && "xl:flex-row xl:overflow-x-auto"
        )}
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
              className={cn(tabItemClass(active, "rail"), rail ? "xl:justify-between" : "xl:w-auto")}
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
      <Button type="button" variant="ghost" className={cn("hidden shrink-0 md:inline-flex", rail && "xl:justify-start xl:px-2.5")} {...howProps}>
        <Info aria-hidden />
        How it works
      </Button>
      {showKeyHint && (
        <KeyHints
          items={[{ keys: ["J", "K"], label: "Move between requests" }]}
          className={cn("lg:hidden xl:flex", rail && "xl:px-2.5")}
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
