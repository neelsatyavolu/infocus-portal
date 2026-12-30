import { ListSkeleton, LoadingRegion, PageHeaderSkeleton, ToolbarSkeleton } from "@/components/kit/skeleton";

/** Shaped like the page: title, the one-card status strip, the filter row, then rows. */
export function LivestreamsSkeleton() {
  return (
    <LoadingRegion label="Loading livestreams…" className="space-y-6">
      <PageHeaderSkeleton actions={2} />
      <div aria-hidden className="h-[7.5rem] rounded-xl bg-card motion-safe:animate-pulse" />
      <ToolbarSkeleton start={1} end={0} />
      <ListSkeleton rows={6} />
    </LoadingRegion>
  );
}
