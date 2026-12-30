import { Skeleton } from "@/components/kit/skeleton";
import { cn } from "@/src/lib/utils";
import { HEADER_HIDDEN_WHEN_STACKED } from "./board-columns";
import { LIST_BODY, MEETING_ROW_GRID, ROW_INSET, ROW_LIST } from "./meeting-row-parts";

/**
 * A list panel while the meetings load, shaped like the real one: the header (hidden when
 * stacked, like the real header) over rows on the real grid. The Meetings tab places it where the
 * panel will be, so nothing moves when the list arrives. `actions`: the Upcoming rows, with their
 * day column and Agenda button; without it, the Past rows.
 */
export function ListPanelSkeleton({ rows, description = false, actions = false }: { rows: number; description?: boolean; actions?: boolean }) {
  return (
    <div aria-hidden className={cn("rounded-xl bg-card", HEADER_HIDDEN_WHEN_STACKED)}>
      <div className={cn("pb-2 pt-4 md:pt-5", ROW_INSET)}>
        <div className="flex min-h-8 items-center">
          <Skeleton className="h-4 w-24" />
        </div>
        {description ? <Skeleton className="mb-1 h-3 w-20" /> : null}
      </div>
      <div className={cn(ROW_LIST, LIST_BODY)}>
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} className={actions ? MEETING_ROW_GRID : "space-y-2.5 py-4"}>
            {actions ? (
              <div className="col-span-2 flex items-center gap-2 md:col-span-1 md:flex-col md:items-start">
                <Skeleton className="h-3.5 w-12" />
                <Skeleton className="h-3 w-14" />
              </div>
            ) : null}
            <div className="min-w-0 space-y-2">
              <Skeleton className={cn("h-3.5", index % 3 === 1 ? "w-1/2" : "w-2/3")} />
              <Skeleton className="h-3 w-1/3" />
            </div>
            {actions ? <Skeleton className="h-control w-14 md:h-control-sm md:w-[7.5rem]" /> : <Skeleton className="h-3 w-24" />}
          </div>
        ))}
      </div>
    </div>
  );
}
