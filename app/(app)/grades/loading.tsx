import { LoadingRegion } from "@/components/kit/skeleton";
import { GradesHeaderSkeleton, GradesOverviewSkeleton, GradesTabsSkeleton } from "@/components/grades/grades-skeleton";

/** Same shape as the Grades Overview (tabs, title, grade band, panels), so arriving doesn't jump. */
export default function Loading() {
  return (
    <LoadingRegion label="Loading grades" className="grid min-w-0 grid-cols-1 gap-4">
      <GradesTabsSkeleton />
      <div className="min-w-0 space-y-6">
        <GradesHeaderSkeleton eyebrow />
        <GradesOverviewSkeleton />
      </div>
    </LoadingRegion>
  );
}
