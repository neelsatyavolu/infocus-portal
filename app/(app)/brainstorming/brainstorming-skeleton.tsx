import { LoadingRegion, Skeleton } from "@/components/kit/skeleton";
import { PageHeadSkeleton } from "@/components/package-stages/page-head-skeleton";
import { RailCardSkeleton } from "@/components/package-stages/stage-states";
import { PROOF_OF_CONTACT_SLOTS } from "@/src/lib/package-brainstorm";

export const LOADING_LABEL = "Loading your packages…";

/**
 * Same shape and order as the page body (PackageWorkspace) in its usual state (PENDING), so
 * nothing jumps when the data arrives: the materials beside the rail (Where it stands, Feedback)
 * from xl; below xl the materials, Where it stands, then Feedback, which waits at the bottom
 * until it has notes.
 */
export function BrainstormingBodySkeleton() {
  return (
    <div aria-hidden className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="flex flex-col gap-4 rounded-xl bg-card p-4 max-lg:order-1">
        <div>
          <div className="flex min-h-8 items-center">
            <Skeleton className="h-4 w-24" />
          </div>
          <Skeleton className="my-0.5 h-3.5 w-4/5" />
        </div>
        <div className="space-y-5">
          <div className="space-y-2">
            <Skeleton className="h-3 w-32" />
            <div className="grid gap-2 sm:grid-cols-3">
              {PROOF_OF_CONTACT_SLOTS.map((slot) => (
                <div key={slot} className="flex items-center gap-3 rounded-lg bg-well p-2 sm:block sm:p-0">
                  <Skeleton className="h-16 w-16 shrink-0 rounded-md sm:h-36 sm:w-full sm:rounded-none" />
                  <div className="flex-1 sm:flex sm:h-11 sm:items-center sm:px-3">
                    <Skeleton className="h-3 w-24" />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <Skeleton className="h-3 w-40" />
            <div className="flex flex-col gap-2 sm:flex-row">
              <Skeleton className="h-control flex-1 rounded-md" />
              <Skeleton className="h-control rounded-md sm:w-28" />
            </div>
          </div>
        </div>
      </div>
      <div className="space-y-4 max-lg:contents">
        <RailCardSkeleton lines={1} className="max-lg:order-2" />
        <RailCardSkeleton lines={2} className="max-lg:order-5" />
      </div>
    </div>
  );
}

/** The route's loading view (loading.tsx): header, then the body skeleton. */
export function BrainstormingSkeleton() {
  return (
    <LoadingRegion label={LOADING_LABEL} className="space-y-6 lg:pb-18">
      <PageHeadSkeleton eyebrow packageTitle phoneLines={2} actions={["icon", "button"]} />
      <BrainstormingBodySkeleton />
    </LoadingRegion>
  );
}
