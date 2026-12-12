import type { ReactNode } from "react";
import { LoadingRegion, PageHeaderSkeleton, Skeleton } from "@/components/kit/skeleton";
import { cn } from "@/src/lib/utils";

/**
 * A flush panel: header row (title, optional tag, optional h-10 action of `action` width) over a
 * rule, then the body.
 */
function PanelBlock({
  tag = true,
  action,
  children
}: {
  tag?: boolean;
  action?: string;
  children: ReactNode;
}) {
  return (
    <div aria-hidden className="min-w-0">
      <div className="mb-3 flex min-h-10 items-center gap-2">
        <Skeleton className="h-6 w-24" />
        {tag ? <Skeleton className="h-5 w-16" /> : null}
        {action ? <Skeleton className={cn("ml-auto h-10 rounded-md", action)} /> : null}
      </div>
      <div className="@container border border-border bg-card">{children}</div>
    </div>
  );
}

/** Cast: Show manager (label row, picker, rotation line) and Anchors (label row, two pickers). */
function CastBlock() {
  return (
    <PanelBlock tag={false}>
      <div className="space-y-3 px-4 py-4 md:px-5">
        <div className="flex min-h-8 items-center gap-2">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-5 w-16" />
        </div>
        <div className="space-y-2">
          <Skeleton className="h-10 w-full rounded-md" />
          <Skeleton className="h-3 w-40" />
        </div>
      </div>
      <div className="@container space-y-3 border-t border-border px-4 py-4 md:px-5">
        <div className="flex min-h-8 items-center gap-2">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-5 w-28" />
          <Skeleton className="ml-auto h-8 w-24 rounded-md" />
        </div>
        <div className="grid gap-3 @lg:grid-cols-2">
          {[0, 1].map((index) => (
            <Skeleton key={index} className="h-10 w-full rounded-md" />
          ))}
        </div>
      </div>
    </PanelBlock>
  );
}

/** Show roles: one 64px row per crew role. */
function RolesBlock() {
  return (
    <PanelBlock action="w-32">
      <div className="divide-y divide-border">
        {Array.from({ length: 5 }, (_, index) => (
          <div key={index} className="flex min-h-16 items-center gap-3 px-4 md:px-5">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-4 w-32" />
            <Skeleton className="ml-auto h-5 w-20" />
          </div>
        ))}
      </div>
    </PanelBlock>
  );
}

/** Packages: the show's two 80px rows. */
function PackagesBlock() {
  return (
    <PanelBlock action="w-32">
      <div className="divide-y divide-border">
        {[0, 1].map((index) => (
          <div key={index} className="flex min-h-20 items-center gap-3 bg-card px-4 md:px-5">
            <Skeleton className="h-3 w-5" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-3 w-1/3" />
            </div>
          </div>
        ))}
      </div>
    </PanelBlock>
  );
}

/** The overview's shape while it loads (header, show strip, the three panels), so nothing jumps. */
export function ShowSkeleton() {
  return (
    <LoadingRegion label="Loading the show" className="@container">
      <PageHeaderSkeleton actions={2} className="py-6 md:px-8" />
      <div aria-hidden className="grid auto-cols-[minmax(8rem,1fr)] grid-flow-col gap-px overflow-hidden">
        {Array.from({ length: 8 }, (_, index) => (
          <Skeleton key={index} className="h-20 rounded-none" />
        ))}
      </div>
      <div className="mt-6 grid items-start gap-6 @3xl:grid-cols-[minmax(0,1.6fr)_minmax(21rem,1fr)] @5xl:gap-8">
        <div className="min-w-0 space-y-6">
          <RolesBlock />
          <PackagesBlock />
        </div>
        <CastBlock />
      </div>
    </LoadingRegion>
  );
}

/** The generator app while its code loads. */
export function GeneratorAppSkeleton() {
  return (
    <LoadingRegion label="Loading the generator">
      <Skeleton className="h-[60vh] w-full rounded-md" />
    </LoadingRegion>
  );
}

/** The whole generator view before the page knows its mode: the back link and the app block. */
export function GeneratorSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-8 w-40 rounded-md" />
      <GeneratorAppSkeleton />
    </div>
  );
}
