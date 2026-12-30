import { Skeleton } from "@/components/kit/skeleton";
import { cn } from "@/src/lib/utils";

/** Field placeholders for the Day panel's sections (two labelled pairs of h-9 fields). */
export function DaySectionsSkeleton() {
  return (
    <div aria-hidden className="space-y-5">
      {[0, 1].map((index) => (
        <div key={index} className="space-y-2">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-control w-full rounded-md" />
          <Skeleton className="h-control w-full rounded-md" />
        </div>
      ))}
    </div>
  );
}

/** The docked Day panel's shape: a header bar (date and tags), then its sections. */
export function DayPanelSkeleton({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("flex-col overflow-hidden rounded-xl bg-card", className)}>
      <div className="space-y-2 p-4 pb-2 md:p-5 md:pb-2">
        <Skeleton className="h-5 w-44" />
        <Skeleton className="h-5 w-20" />
      </div>
      <div className="p-4 md:p-5 md:pt-3">
        <DaySectionsSkeleton />
      </div>
    </div>
  );
}
