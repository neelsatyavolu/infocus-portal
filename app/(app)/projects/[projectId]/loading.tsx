import { LoadingRegion, Skeleton } from "@/components/kit/skeleton";

const TILE_GRID = "grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(16rem,1fr))] sm:gap-4";
const TOOL = "h-control rounded-md";

/**
 * Shaped like the project assets page: title,
 * one toolbar row, folder tiles and asset cards with the real cards' row heights.
 */
export default function ProjectLoading() {
  return (
    <LoadingRegion label="Loading project" className="space-y-6">
      <div
        aria-hidden
        className="flex flex-wrap items-end gap-x-6 gap-y-4"
      >
        <div className="min-w-0 flex-[1_1_320px] space-y-2.5">
          <Skeleton className="h-7 w-[280px] max-w-full" />
          <Skeleton className="h-4 w-[220px] max-w-full" />
        </div>
        <div className="flex shrink-0 gap-2">
          <Skeleton className="h-control w-control rounded-md" />
          <Skeleton className="h-control w-24 rounded-md" />
        </div>
      </div>

      <div aria-hidden className="flex items-center gap-3">
        <Skeleton className={"h-4 w-4 rounded-[5px]"} />
        <Skeleton className={`${TOOL} w-24 lg:w-72`} />
        <span className="flex-1" />
        <Skeleton className={`${TOOL} w-control sm:w-28`} />
        <Skeleton className={`${TOOL} w-20`} />
      </div>

      <div aria-hidden className="space-y-2">
        <span className="flex h-10 items-center"><Skeleton className="h-5 w-28" /></span>
        <div className={TILE_GRID}>
          {Array.from({ length: 5 }, (_, index) => (
            <span key={index} className="flex h-16 items-center gap-3 rounded-xl bg-card px-4 sm:h-[72px]">
              <Skeleton className="h-control w-control shrink-0 rounded-md max-sm:hidden" />
              <span className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-3.5 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </span>
            </span>
          ))}
        </div>
      </div>

      <div aria-hidden className="space-y-2">
        <span className="flex h-10 items-center"><Skeleton className="h-5 w-28" /></span>
        <div className={TILE_GRID}>
          {Array.from({ length: 10 }, (_, index) => (
            <span key={index} className="flex flex-col overflow-hidden rounded-xl bg-card">
              <Skeleton aspect="16/9" className="rounded-none" />
              <span className="flex flex-col gap-1.5 px-4 pb-4 pt-2.5 max-sm:px-3 max-sm:pb-3">
                <span className="flex h-8 items-center max-sm:h-[3.25rem] max-sm:items-start max-sm:pt-1.5">
                  <Skeleton className="h-4 w-3/4" />
                </span>
                <Skeleton className="h-5 w-20" />
                <span className="flex h-[18px] items-center">
                  <Skeleton className="h-3 w-1/2" />
                </span>
              </span>
            </span>
          ))}
        </div>
      </div>
    </LoadingRegion>
  );
}
