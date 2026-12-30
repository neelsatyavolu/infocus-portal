import type { ReactNode } from "react";
import { LoadingRegion, PageHeaderSkeleton, Skeleton } from "@/components/kit/skeleton";

/** A card's header row (title, optional state and action) over its body. */
function PanelBlock({ tag = true, action = false, children }: { tag?: boolean; action?: boolean; children: ReactNode }) {
  return (
    <div aria-hidden className="min-w-0 rounded-xl bg-card px-4 pb-2 pt-4 md:px-6 md:pt-5">
      <div className="flex min-h-8 items-center gap-3 pb-2">
        <Skeleton className="h-5 w-28" />
        {tag ? <Skeleton className="h-4 w-20" /> : null}
        {action ? <Skeleton className="ml-auto h-control-sm w-28" /> : null}
      </div>
      {children}
    </div>
  );
}

function RowsBlock({ rows }: { rows: number }) {
  return (
    <PanelBlock action>
      <div className="divide-y divide-border">
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} className="flex min-h-[60px] items-center gap-4">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-4 w-36" />
            <Skeleton className="ml-auto h-4 w-16" />
          </div>
        ))}
      </div>
    </PanelBlock>
  );
}

/** Cast: Show manager (label row, picker) and Anchors (label row, two pickers). */
function CastBlock() {
  return (
    <PanelBlock tag={false}>
      <div className="divide-y divide-border">
        {[1, 2].map((pickers) => (
          <div key={pickers} className="space-y-3 py-4 md:py-5">
            <div className="flex min-h-8 items-center justify-between">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-control-sm w-24" />
            </div>
            {Array.from({ length: pickers }, (_, index) => (
              <Skeleton key={index} className="h-field w-full" />
            ))}
          </div>
        ))}
      </div>
    </PanelBlock>
  );
}

/** ShowDateStrip's cells. */
export function StripSkeleton() {
  return (
    <div aria-hidden className="grid auto-cols-[minmax(8.25rem,1fr)] grid-flow-col gap-0.5 overflow-hidden rounded-xl bg-card p-1.5">
      {Array.from({ length: 8 }, (_, index) => (
        <div key={index} className="h-20 space-y-2.5 px-2.5 py-3">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-3 w-16" />
          <Skeleton className="h-3 w-20" />
        </div>
      ))}
    </div>
  );
}

/** The overview's shape while it loads (header, show strip, the cards), so nothing jumps. */
export function ShowSkeleton() {
  return (
    <LoadingRegion label="Loading the show" className="@container space-y-6">
      <div className="space-y-5">
        <PageHeaderSkeleton actions={2} />
        <StripSkeleton />
      </div>
      <div className="grid items-start gap-4 @3xl:grid-cols-[minmax(0,1.6fr)_minmax(21rem,1fr)]">
        <div className="min-w-0 space-y-4">
          <RowsBlock rows={3} />
          <RowsBlock rows={2} />
        </div>
        <CastBlock />
      </div>
    </LoadingRegion>
  );
}

/** The generator app while its code and first data load: the open show, the roles, the member pool. */
export function GeneratorAppSkeleton() {
  return (
    <LoadingRegion label="Loading the generator" className="space-y-6">
      <PageHeaderSkeleton actions={1} />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0 space-y-4">
          <RowsBlock rows={3} />
          <RowsBlock rows={5} />
        </div>
        <CastBlock />
      </div>
    </LoadingRegion>
  );
}

/** The whole generator view before the page knows its mode: the back link and the app block. */
export function GeneratorSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-8 w-40" />
      <GeneratorAppSkeleton />
    </div>
  );
}
