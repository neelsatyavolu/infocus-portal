import { Skeleton } from "@/components/kit/skeleton";
import { cn } from "@/src/lib/utils";

/**
 * The queue while it loads, on the same grid as the real content (summary tiles, the
 * "Upcoming shows" heading, the rundown), so nothing jumps when the data arrives.
 * tiles=4 is the producers' strip (the last two take a row each on phones); 2 is website managers'.
 */
export function QueueSkeleton({ tiles = 4, rows = 8 }: { tiles?: 2 | 4; rows?: number }) {
  return (
    <div role="status" aria-busy="true" aria-label="Loading the publishing queue" className="@container space-y-6">
      <div aria-hidden className={cn("grid grid-cols-2 gap-3 sm:gap-4", tiles === 4 && "@min-[56rem]:grid-cols-4")}>
        {Array.from({ length: tiles }, (_, index) => (
          <div
            key={index}
            className={cn("space-y-2.5 rounded-xl bg-card p-4 md:p-5", tiles === 4 && index > 1 && "max-sm:col-span-2")}
          >
            <Skeleton className="h-3.5 w-20" />
            <Skeleton className="h-6 w-24 max-w-full" />
            <Skeleton className={cn("h-3.5 w-36 max-w-full", index < 2 && "max-sm:hidden")} />
          </div>
        ))}
      </div>
      <div aria-hidden className="space-y-3 pt-2">
        <div className="space-y-2">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-3.5 w-56 max-w-full" />
        </div>
        <div className="space-y-0.5 rounded-xl bg-card p-1.5 md:p-2">
          {Array.from({ length: rows }, (_, index) => (
            <div
              key={index}
              className="grid items-center gap-x-4 gap-y-3 px-2.5 py-3 md:px-4 @min-[54rem]:grid-cols-[13rem_minmax(0,1fr)]"
            >
              <div className="space-y-2">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3 w-24" />
              </div>
              <div className="grid gap-2 max-md:hidden md:grid-cols-2">
                <Skeleton className="h-14 rounded-lg" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
