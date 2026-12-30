import { LoadingRegion, Skeleton } from "@/components/kit/skeleton";

/**
 * The review page while it loads, shaped like the real one so nothing jumps: the title
 * row (title, status, version picker), the approval path or one line, the actions,
 * then from 1024px the viewport-high split (player card | 14px splitter | panel), stacked below.
 */
export function ReviewSkeleton({ guest = false }: { guest?: boolean }) {
  return (
    <LoadingRegion label="Loading review" className="flex flex-col gap-4 lg:h-[calc(100dvh-var(--app-header-h,3.5rem)-4rem)]">
      <div aria-hidden className="flex flex-wrap items-start gap-x-6 gap-y-3">
        <div className="min-w-0 flex-[1_1_22rem]">
          {guest ? <Skeleton className="mb-2 h-3 w-40" /> : null}
          <div className="flex min-h-control flex-wrap items-center gap-x-4 gap-y-1.5">
            <Skeleton className="h-6 w-64 max-w-full" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="hidden h-control w-40 rounded-md lg:block" />
          </div>
          <Skeleton className={guest ? "mt-1.5 h-3.5 w-80 max-w-full" : "mt-1.5 h-3.5 w-80 max-w-full lg:hidden"} />
          {guest ? null : (
            <div className="mt-2 hidden h-8 items-center gap-6 lg:flex">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-4 w-36" />
            </div>
          )}
        </div>
        {guest ? null : (
          <div className="hidden gap-2 lg:flex">
            <Skeleton className="h-control w-28 rounded-md" />
            <Skeleton className="h-control w-control rounded-md" />
            <Skeleton className="h-control w-28 rounded-md" />
          </div>
        )}
      </div>

      <div aria-hidden className="flex flex-col gap-4 lg:grid lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,1fr)_14px_minmax(320px,420px)] lg:gap-0">
        <div className="space-y-4 lg:min-h-0 lg:pr-2">
          <div className="rounded-xl bg-card p-2 sm:p-3 max-lg:portrait:rounded-none max-lg:portrait:bg-transparent max-lg:portrait:p-0 lg:flex lg:h-full lg:flex-col lg:justify-center">
            <Skeleton aspect="16/9" className="rounded-lg" />
            <div className="mt-2 space-y-2 px-1 sm:px-2 max-lg:portrait:pb-2">
              <Skeleton className="h-1.5 w-full rounded-full" />
              <div className="flex items-center gap-2">
                <Skeleton className="h-8 w-8 rounded-md" />
                <Skeleton className="h-4 w-28" />
                <span className="flex-1" />
                <Skeleton className="h-8 w-12 rounded-md" />
              </div>
            </div>
          </div>
          <div className="flex gap-2 lg:hidden">
            <Skeleton className="h-control flex-1 rounded-md" />
            <Skeleton className="h-control w-control rounded-md" />
          </div>
        </div>

        <span className="hidden lg:block" />

        <div className="flex min-h-[28rem] flex-col rounded-xl bg-card lg:ml-2 lg:min-h-0">
          <div className="px-4 pt-4">
            <Skeleton className="h-10 w-56 rounded-lg" />
          </div>
          <div className="flex items-center gap-2 px-4 pt-3">
            <Skeleton className="h-control-sm w-14 rounded-full" />
            <Skeleton className="h-control-sm w-16 rounded-full" />
            <Skeleton className="h-control-sm w-24 rounded-full" />
          </div>
          <div className="flex-1 space-y-2 overflow-hidden px-4 py-3">
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index} className="rounded-lg bg-well p-3">
                <div className="flex items-center gap-2">
                  <Skeleton className="h-6 w-6 rounded-full" />
                  <Skeleton className="h-3.5 w-24" />
                  <span className="flex-1" />
                  <Skeleton className="h-3 w-6" />
                </div>
                <div className="mt-2 space-y-1.5 pl-8">
                  <Skeleton className="h-3.5 w-full" />
                  <Skeleton className={index % 2 ? "h-3.5 w-1/2" : "h-3.5 w-3/4"} />
                </div>
              </div>
            ))}
          </div>
          <div className="space-y-2 px-4 pb-4 pt-3">
            <Skeleton className="h-14 w-full rounded-md" />
            <div className="flex h-control items-center justify-between">
              <Skeleton className="h-6 w-28" />
              <Skeleton className="h-control w-20 rounded-md" />
            </div>
          </div>
        </div>
      </div>
    </LoadingRegion>
  );
}
