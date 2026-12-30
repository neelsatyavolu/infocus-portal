import { LoadingRegion, Skeleton, SkeletonText } from "@/components/kit/skeleton";
import { PageHeadSkeleton } from "@/components/package-stages/page-head-skeleton";
import type { CycleStageSlug } from "@/src/lib/package-cycle-gates";
import { cn } from "@/src/lib/utils";

/** A card beside the media (Where it stands, Feedback) while it loads. */
export function RailCardSkeleton({ lines, className }: { lines: number; className?: string }) {
  return (
    <div aria-hidden className={cn("rounded-xl bg-card p-4", className)}>
      <div className="flex min-h-8 items-center">
        <Skeleton className="h-4 w-32" />
      </div>
      <SkeletonText lines={lines} className="mt-3" />
    </div>
  );
}

/**
 * Page-shaped loading view for a stage: the header (or the producer decision bar), then
 * the media panel beside the rail, in the same grid and phone order as the real page (students:
 * Where it stands, media, then feedback, which waits below the media until it has notes).
 * A-roll draws a clip grid; Initial and Final Cut draw one 16:9 player. Producers' Final Cut adds
 * a second rail panel. Also the route loading.tsx for the stage pages.
 */
export function StageWorkspaceSkeleton({
  slug,
  embedded = false,
  className
}: {
  slug?: CycleStageSlug;
  embedded?: boolean;
  className?: string;
}) {
  const clips = slug === "a-roll" || !slug;
  return (
    <LoadingRegion label="Loading stage" className={cn(embedded ? "space-y-4" : "space-y-6 lg:pb-18", className)}>
      {embedded ? (
        <div
          aria-hidden
          className="flex flex-wrap items-center gap-3 rounded-xl bg-card px-4 py-3"
        >
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-4 w-64 max-w-full" />
          <span className="flex-1" />
          <Skeleton className="h-control w-28 rounded-md" />
          <Skeleton className="h-control w-24 rounded-md" />
        </div>
      ) : (
        <PageHeadSkeleton
          eyebrow
          packageTitle
          phoneLines={2}
          actions={slug === "a-roll" ? ["icon"] : ["icon", "button"]}
        />
      )}
      <div
        aria-hidden
        className={cn(
          "grid grid-cols-1 items-start gap-4",
          embedded ? "xl:grid-cols-[minmax(0,1fr)_24rem]" : "lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem]"
        )}
      >
        <div
          className={cn(
            "space-y-4 rounded-xl bg-card p-4",
            !embedded && "max-lg:order-3"
          )}
        >
          <div className="flex min-h-8 items-center justify-between gap-3">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-4 w-40" />
          </div>
          {clips ? (
            <div className="@container">
              <div className="grid grid-cols-2 gap-3 @md:grid-cols-3 @3xl:grid-cols-4">
                {Array.from({ length: 4 }, (_, index) => (
                  <Skeleton key={index} aspect="16/9" className="rounded-md" />
                ))}
              </div>
            </div>
          ) : (
            <Skeleton aspect="16/9" className="rounded-md" />
          )}
        </div>
        {embedded ? (
          <div className="space-y-4">
            <RailCardSkeleton lines={3} />
            {slug === "final-cut" ? <RailCardSkeleton lines={2} /> : null}
          </div>
        ) : (
          <div className="space-y-4 max-lg:contents">
            <RailCardSkeleton lines={2} className="max-lg:order-1" />
            <RailCardSkeleton lines={2} className="max-lg:order-5" />
          </div>
        )}
      </div>
    </LoadingRegion>
  );
}
