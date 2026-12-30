import { CardGrid } from "@/components/kit/layout";
import { Skeleton } from "@/components/kit/skeleton";
import { cn } from "@/src/lib/utils";

const ROWS = 8;
const FIELDS = 4;

/** Field rows in the label | value | [reveal][copy] columns of the real ones (label over value when narrow). */
function FieldRowsSkeleton({ count }: { count: number }) {
  return (
    <div className="divide-y divide-border">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="grid min-h-[4.0625rem] grid-cols-[minmax(0,1fr)_4.25rem] items-center gap-x-3 @[28rem]:min-h-[3.6875rem] @[28rem]:grid-cols-[7rem_minmax(0,1fr)_4.25rem]">
          <Skeleton className="col-start-1 row-start-1 h-3 w-16" />
          <Skeleton className={cn("col-start-1 row-start-2 h-4 max-w-full @[28rem]:col-start-2 @[28rem]:row-start-1", index % 2 ? "w-28" : "w-44")} />
          <Skeleton className="col-start-2 row-span-2 row-start-1 h-8 w-full rounded-md @[28rem]:col-start-3 @[28rem]:row-span-1" />
        </div>
      ))}
    </div>
  );
}

function DetailHeaderSkeleton({ actions, className }: { actions: boolean; className?: string }) {
  return (
    <div className={cn("flex min-h-[6.5rem] items-center gap-4 border-b border-border p-4 md:min-h-[5.5rem] md:px-6 md:py-5", className)}>
      <Skeleton className="h-10 w-10 shrink-0 rounded-md" />
      <span className="flex-1 space-y-2">
        <Skeleton className="h-5 w-48 max-w-full" />
        <Skeleton className="h-3.5 w-32" />
      </span>
      {actions ? <Skeleton className="h-8 w-36 rounded-md" /> : null}
    </div>
  );
}

/**
 * The vault panel while it loads, in the same shape as the real one. Container queries follow
 * the page's layouts: rows with a sticky search and a chips/count row (narrow); from 56rem the
 * list with its own search-and-chips header beside the detail, whose header is just as tall
 * (`--vault-toolbar-h`, as in the browser); and the Recent activity rail beside the fields
 * from 70rem.
 */
export function VaultPanelSkeleton() {
  return (
    <div aria-hidden className="@container min-w-0">
      <div className="overflow-hidden rounded-xl bg-card [--vault-toolbar-h:7.5rem] @[56rem]:grid @[56rem]:grid-cols-[22rem_minmax(0,1fr)]">
        <div className="min-w-0 @[56rem]:border-r @[56rem]:border-border">
          <div className="px-4 pb-2 pt-4 @[56rem]:flex @[56rem]:border-b @[56rem]:border-border @[56rem]:py-3 @[56rem]:min-h-[var(--vault-toolbar-h)] @[56rem]:flex-col @[56rem]:justify-center @[56rem]:gap-2">
            <Skeleton className="h-control w-full rounded-md" />
            <div className="hidden h-8 items-center @[56rem]:flex">
              <Skeleton className="h-control-sm w-32 rounded-full" />
            </div>
          </div>
          <div className="flex min-h-15 items-center justify-between border-b border-border px-4 pb-3 pt-1 @[56rem]:hidden">
            <Skeleton className="h-control w-40 rounded-full" />
            <Skeleton className="h-3 w-24" />
          </div>
          <div className="max-@[56rem]:divide-y max-@[56rem]:divide-border @[56rem]:space-y-0.5 @[56rem]:p-2">
            {Array.from({ length: ROWS }, (_, index) => (
              <div key={index} className="grid h-16 grid-cols-[2.25rem_minmax(0,1fr)] items-center gap-3 px-4 @[56rem]:h-14 @[56rem]:px-2">
                <Skeleton className="h-9 w-9 rounded-md" />
                <span className="space-y-2">
                  <Skeleton className={cn("h-3.5", index % 3 === 1 ? "w-1/2" : "w-2/3")} />
                  <Skeleton className="h-3 w-1/3" />
                </span>
              </div>
            ))}
          </div>
        </div>
        <div className="hidden min-w-0 @[56rem]:block">
          <DetailHeaderSkeleton actions className="min-h-[var(--vault-toolbar-h)]" />
          <div className="px-6 pb-5 @[70rem]:grid @[70rem]:grid-cols-[minmax(0,40rem)_minmax(16rem,1fr)] @[70rem]:gap-10">
            <FieldRowsSkeleton count={FIELDS} />
            <div className="hidden space-y-3 pt-4 @[70rem]:block">
              <Skeleton className="h-3 w-28" />
              {[0, 1, 2].map((row) => (
                <div key={row} className="space-y-1.5">
                  <Skeleton className={cn("h-3.5", row === 1 ? "w-1/2" : "w-2/3")} />
                  <Skeleton className="h-3 w-16" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** A shared viewer's search, count and cards while they load. */
export function VaultCardsSkeleton() {
  return (
    <div aria-hidden className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Skeleton className="h-control w-full rounded-md sm:w-72" />
        <span className="flex h-5 items-center">
          <Skeleton className="h-3 w-28" />
        </span>
      </div>
      <CardGrid minItemWidth="28rem">
        {[0, 1].map((card) => (
          <div key={card} className="@container rounded-xl bg-card">
            <DetailHeaderSkeleton actions={false} />
            <div className="px-4 pb-4 md:px-6 md:pb-5">
              <FieldRowsSkeleton count={3} />
            </div>
          </div>
        ))}
      </CardGrid>
    </div>
  );
}
