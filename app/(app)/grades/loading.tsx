import { LoadingRegion, PageHeaderSkeleton } from "@/components/kit/skeleton";
import { GradesOverviewSkeleton, GradesTabsSkeleton } from "@/components/grades/grades-skeleton";

/** Same shape as the Grades Overview (tabs, plate, grade band, panels), so arriving doesn't jump. */
export default function Loading() {
  return (
    <LoadingRegion label="Loading grades" className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-[11rem_minmax(0,1fr)] xl:gap-6">
      <GradesTabsSkeleton />
      <div className="min-w-0 space-y-6">
        <PageHeaderSkeleton actions={0} />
        <GradesOverviewSkeleton />
      </div>
    </LoadingRegion>
  );
}
