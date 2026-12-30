import type { ReactNode } from "react";
import { PanelSkeleton, Skeleton } from "@/components/kit/skeleton";
import {
  BAND_GRID_CLASS,
  OVERVIEW_GRID_CLASS,
  OVERVIEW_OTHER_CLASS,
  OVERVIEW_PACKAGES_CLASS,
  OVERVIEW_PARTICIPATION_CLASS,
  OTHER_BODY_CLASS,
  PACKAGE_ROW_CLASS
} from "@/components/grades/grades-layout";
import { cn } from "@/src/lib/utils";

/**
 * Loading shapes for the Grades screen, server-safe so the route's loading.tsx can use them too.
 * They follow the real grids (grades-layout.ts), so nothing jumps when the grades arrive.
 */

/** The section tabs: one strip below xl, a rail of rows from xl. */
export function GradesTabsSkeleton({ count = 2 }: { count?: number } = {}) {
  return (
    <div aria-hidden className="min-w-0">
      <Skeleton className={cn("h-12 max-w-full rounded-lg sm:h-11 xl:hidden", count > 2 ? "w-[36.5rem]" : "w-[12.25rem]")} />
      <div className="space-y-0.5 max-xl:hidden">
        {Array.from({ length: count }, (_, index) => (
          <Skeleton key={index} className="h-9 rounded-md" />
        ))}
      </div>
    </div>
  );
}

/** A page header with the real one's line heights: three lines of text on phones, then `lines`. */
export function GradesHeaderSkeleton({
  eyebrow = false,
  compact = false,
  lines = 2,
  className,
  children
}: {
  eyebrow?: boolean;
  compact?: boolean;
  lines?: 1 | 2;
  className?: string;
  children?: ReactNode;
}) {
  const line = "flex h-[22.5px] items-center";
  return (
    <div aria-hidden className={cn("flex flex-wrap items-end gap-x-6 gap-y-4", className)}>
      <div className="min-w-0 flex-[1_1_320px]">
        {eyebrow ? <Skeleton className="mb-2.5 h-3 w-20" /> : null}
        <Skeleton className={cn("max-w-full", compact ? "h-[25px] w-56 sm:h-7" : "h-[30px] w-40 sm:h-8 xl:h-[35px]")} />
        <div className="mt-1.5 max-w-[70ch]">
          <div className={line}><Skeleton className="h-3.5 w-full" /></div>
          <div className={cn(line, lines < 2 && "sm:hidden")}><Skeleton className="h-3.5 w-4/5 sm:w-1/3" /></div>
          <div className={cn(line, "sm:hidden")}><Skeleton className="h-3.5 w-1/3" /></div>
        </div>
      </div>
      {children}
    </div>
  );
}

export function GradesOverviewSkeleton() {
  return (
    <div aria-hidden className="space-y-4">
      <div className="overflow-hidden rounded-xl bg-card">
        <div className={BAND_GRID_CLASS}>
          <div className="flex h-14 items-center gap-4 sm:h-[114px] sm:flex-col sm:items-start sm:justify-between">
            <Skeleton className="h-3 w-28 max-sm:order-last" />
            <Skeleton className="h-12 w-12" />
            <Skeleton className="h-4 w-16 max-sm:hidden" />
          </div>
          {[0, 1, 2].map((cell) => (
            <div key={cell} className="flex h-[60px] flex-col justify-between sm:h-[114px]">
              <div className="flex items-center justify-between gap-2">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-5 w-20 sm:h-3 sm:w-8" />
              </div>
              <Skeleton className="h-7 w-28 max-sm:hidden" />
              <Skeleton className="h-3 w-40 max-w-full" />
              <Skeleton className="h-1.5 w-full rounded-full" />
            </div>
          ))}
        </div>
      </div>

      <div className={OVERVIEW_GRID_CLASS}>
        {/* Same h-full / xl:h-auto as the real Packages Panel, so the swap doesn't jump. */}
        <div className={cn("h-full rounded-xl bg-card", OVERVIEW_PACKAGES_CLASS)}>
          <div className="flex min-h-14 items-center px-4 md:px-6">
            <Skeleton className="h-4 w-24" />
          </div>
          <div className="divide-y divide-border">
            {[0, 1, 2].map((row) => (
              <div key={row} className={PACKAGE_ROW_CLASS}>
                <div className="col-span-2 space-y-2 sm:col-span-1">
                  <Skeleton className={cn("h-4", row === 1 ? "w-1/2" : "w-3/4")} />
                  <Skeleton className="h-5 w-24" />
                </div>
                {[0, 1].map((stat) => (
                  <div key={stat} className="space-y-2">
                    <Skeleton className="h-3 w-16 sm:ml-auto" />
                    <Skeleton className="h-4 w-14 sm:ml-auto" />
                  </div>
                ))}
                <div className="col-span-2 flex flex-wrap gap-1.5 sm:col-span-3">
                  {[0, 1, 2, 3].map((tag) => (
                    <Skeleton key={tag} className="h-[18px] w-20" />
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="flex min-h-12 items-center px-4 md:px-6">
            <Skeleton className="h-3 w-3/4" />
          </div>
        </div>
        {/* Livestream & portfolio: two parts, side by side from md like the real card. */}
        <div className={cn("h-full rounded-xl bg-card p-4 md:p-6", OVERVIEW_OTHER_CLASS)}>
          <div className="flex min-h-8 items-center">
            <Skeleton className="h-4 w-44" />
          </div>
          <div className={cn("mt-4", OTHER_BODY_CLASS)}>
            {[0, 1].map((part) => (
              <div key={part} className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <Skeleton className="h-3 w-20" />
                  <Skeleton className="h-4 w-14" />
                </div>
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-4/5" />
              </div>
            ))}
          </div>
        </div>
        <PanelSkeleton rows={5} className={cn("h-full", OVERVIEW_PARTICIPATION_CLASS)} />
      </div>
    </div>
  );
}
