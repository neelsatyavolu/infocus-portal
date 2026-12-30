import { GradesHeaderSkeleton, GradesTabsSkeleton } from "@/components/grades/grades-skeleton";
import { LoadingRegion, Skeleton } from "@/components/kit/skeleton";
import { PhoneListSkeleton } from "./cycle-grades-list";

const COLUMNS = ["w-28", "w-10", "w-10", "w-10", "w-10", "w-14", "w-16", "w-20", "w-14", "w-20", "w-24"];
const ACTIONS = ["sm:w-[8.5rem]", "sm:w-[6.25rem]", "sm:w-[11.5rem]", "sm:w-[9.5rem]"];

/** Grade Editor route skeleton: section tabs, title, and one work panel (toolbar, then the table or, below lg, the row list). */
export default function Loading() {
  return (
    <LoadingRegion label="Loading Grade Editor" className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-[11rem_minmax(0,1fr)] xl:gap-6">
      <GradesTabsSkeleton count={6} />
      <div className="flex min-w-0 flex-col gap-5 lg:h-[calc(100dvh-var(--app-header-h,4rem)-8rem)] lg:min-h-[36rem] xl:h-[calc(100dvh-var(--app-header-h,4rem)-4rem)]">
        <GradesHeaderSkeleton compact lines={1} className="max-xl:[&>div:first-child]:basis-full">
          <div className="grid grid-cols-2 gap-2 max-sm:w-full sm:flex">
            {ACTIONS.map((width) => (
              <Skeleton key={width} className={`h-control rounded-md ${width}`} />
            ))}
          </div>
        </GradesHeaderSkeleton>
        <div aria-hidden className="min-h-0 flex-1 overflow-hidden rounded-xl bg-card">
          <div className="space-y-3 p-4 pb-1 lg:pb-2">
            <div className="flex items-center gap-2">
              <Skeleton className="h-control min-w-0 flex-1 rounded-md md:max-w-72" />
              <Skeleton className="h-control w-36 rounded-md max-md:hidden" />
              <span className="flex-1 max-md:hidden" />
              <Skeleton className="h-control w-control rounded-md" />
              <Skeleton className="h-control w-36 rounded-md max-md:hidden" />
            </div>
            <div className="flex gap-2 overflow-hidden">
              {["w-16", "w-28", "w-28"].map((width, index) => (
                <Skeleton key={index} className={`h-11 shrink-0 rounded-full lg:h-control-sm ${width}`} />
              ))}
            </div>
          </div>
          <div className="lg:hidden">
            <PhoneListSkeleton />
          </div>
          <div className="max-lg:hidden">
            <div className="h-[70px] border-b border-border" />
            {Array.from({ length: 10 }, (_, row) => (
              <div key={row} className="flex h-12 items-center justify-between gap-4 border-b border-border px-4 last:border-b-0">
                {COLUMNS.map((width, index) => (
                  <Skeleton key={index} className={`h-3.5 shrink-0 ${width}`} />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </LoadingRegion>
  );
}
