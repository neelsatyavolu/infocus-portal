import { Skeleton } from "@/components/kit/skeleton";

/** The roster card: search and sort, the filter chips, then member rows. */
function RosterSkeleton() {
  return (
    <div className="min-w-0 overflow-hidden rounded-xl bg-card">
      <div className="space-y-2 px-4 pb-2.5 pt-4">
        <div className="flex gap-2">
          <Skeleton className="h-control flex-1 rounded-md" />
          <Skeleton className="h-control w-control rounded-md" />
        </div>
        <div className="flex gap-2">
          {["w-14", "w-24", "w-24"].map((width, index) => (
            <Skeleton key={index} className={`h-11 rounded-full md:h-control-sm ${width}`} />
          ))}
        </div>
      </div>
      <div className="p-1.5 pt-0">
        {Array.from({ length: 10 }, (_, index) => (
          <div key={index} className="flex min-h-[57px] items-center gap-3 px-3 py-2">
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className={index % 3 === 1 ? "h-3.5 w-1/2" : "h-3.5 w-2/3"} />
              <Skeleton className="h-3 w-3/4" />
            </div>
            <Skeleton className="h-1.5 w-12 shrink-0 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Roster on the left, the selected person's note on the right (roster only on phones). */
export function MembersBodySkeleton() {
  return (
    <div aria-hidden className="grid min-w-0 gap-5 lg:grid-cols-[22rem_minmax(0,1fr)]">
      <RosterSkeleton />
      <div className="flex flex-col gap-5 rounded-xl bg-card p-6 max-lg:hidden">
        <div className="space-y-2">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-3 w-40" />
        </div>
        <div className="grid grow grid-cols-[2fr_1fr] gap-6">
          <div className="flex flex-col gap-3">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="min-h-40 w-full grow rounded-md" />
          </div>
          <div className="space-y-4">
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-3 w-4/5" />
          </div>
        </div>
      </div>
    </div>
  );
}
