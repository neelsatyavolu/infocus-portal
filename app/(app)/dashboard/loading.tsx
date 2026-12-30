import { LoadingRegion } from "@/components/kit/skeleton";
import { PageHeadSkeleton } from "@/components/package-stages/page-head-skeleton";

const BLOCK = "block rounded-xl bg-card motion-safe:animate-pulse";

/**
 * Home's loading view, shaped like the student grid (the largest group): the header, then
 * My package (2/3) beside Grade, and Activity (2/3) beside This week. The same blocks read as the
 * producer strip, grid and rail. The shell's top bar already draws the pending-route bar, so
 * there is no second progress bar here.
 */
export default function DashboardLoading() {
  return (
    <LoadingRegion className="space-y-8">
      <PageHeadSkeleton lines={3} actions={["button", "button"]} />
      <div aria-hidden className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <span className={`${BLOCK} h-64 md:col-span-2`} />
        <span className={`${BLOCK} h-64`} />
        <span className={`${BLOCK} h-64 max-md:h-28 xl:col-start-3 xl:row-start-2`} />
        <span className={`${BLOCK} h-64 md:col-span-2 xl:col-start-1 xl:row-start-2`} />
      </div>
    </LoadingRegion>
  );
}
