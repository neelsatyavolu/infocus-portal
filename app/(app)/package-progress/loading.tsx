import { LoadingRegion, Skeleton } from "@/components/kit/skeleton";
import { PageHeadSkeleton } from "@/components/package-stages/page-head-skeleton";
import { RosterSkeleton } from "./roster-list";

/** Shaped like the roster: cycles, header, the toolbar (chips; mode, cycle, refresh), then the table rows. */
export default function PackageProgressLoading() {
  return (
    <LoadingRegion label="Loading the roster" className="grid w-full grid-cols-1 gap-6 xl:grid-cols-[11rem_minmax(0,1fr)]">
      <div aria-hidden className="mt-2 hidden space-y-1 xl:block">
        {[0, 1, 2].map((cycle) => (
          <div key={cycle} className="space-y-2 px-3 py-2.5">
            <Skeleton className="h-3.5 w-14" />
            <Skeleton className="h-3 w-28" />
          </div>
        ))}
      </div>
      <div className="min-w-0 space-y-6">
        <PageHeadSkeleton eyebrow phoneLines={2} actions={["icon", "button"]} />
        <div aria-hidden className="flex flex-wrap items-center gap-2">
          <Skeleton className="h-11 w-[86px] sm:order-last sm:h-control sm:w-52" />
          <Skeleton className="h-11 flex-1 sm:hidden" />
          <Skeleton className="h-24 w-full sm:mr-auto sm:h-control sm:w-[36rem]" />
        </div>
        <div className="overflow-hidden rounded-xl bg-card">
          <RosterSkeleton />
        </div>
      </div>
    </LoadingRegion>
  );
}
