import { LoadingRegion, PageHeaderSkeleton, Skeleton } from "@/components/kit/skeleton";

/**
 * Shaped like the common case, a package not on YouTube yet: the title with its Back button and
 * the one-line status card. A published package grows the video and embed code in its place,
 * instead of a large video block collapsing for every unpublished one.
 */
export default function PublicationLoading() {
  return (
    <LoadingRegion label="Loading the package" className="space-y-6">
      <PageHeaderSkeleton actions={1} />
      <div aria-hidden className="flex min-w-0 items-center gap-3 rounded-xl bg-card p-4 md:p-6">
        <Skeleton className="size-4 shrink-0" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
    </LoadingRegion>
  );
}
