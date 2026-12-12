import { LoadingRegion, PageHeaderSkeleton, Skeleton, ToolbarSkeleton } from "@/components/kit/skeleton";
import { RosterSkeleton } from "./roster-list";

/** Shaped like the roster: header plate, the toolbar (chips; mode, cycle, refresh), then the table rows. */
export default function PackageProgressLoading() {
  return (
    <LoadingRegion label="Loading the roster" className="mx-auto grid w-full max-w-[96rem] grid-cols-1 gap-6 xl:grid-cols-[11rem_minmax(0,1fr)]">
      <Skeleton className="hidden h-48 rounded-md xl:block" />
      <div className="min-w-0 space-y-5">
        <PageHeaderSkeleton actions={2} />
        <ToolbarSkeleton start={3} end={3} />
        <div className="overflow-hidden rounded-md border border-border bg-card">
          <RosterSkeleton />
        </div>
      </div>
    </LoadingRegion>
  );
}
