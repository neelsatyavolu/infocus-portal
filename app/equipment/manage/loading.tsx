import { LoadingRegion, ListSkeleton, Skeleton, TableSkeleton } from "@/components/kit/skeleton";
import { TAB_LIST_CLASS, tabItemClass } from "@/components/kit/tab-styles";
import { PageHeader } from "@/components/page-header";
import { cn } from "@/src/lib/utils";

const TABS = ["w-14", "w-24 max-sm:w-[5.5rem]", "w-16", "w-14"];
const CHIPS = ["w-16", "w-[4.5rem]", "w-[4.5rem]", "w-24"];

/** Shown while the server checks Manage access: the page's own header, tabs, filters and Out list. */
export default function Loading() {
  return (
    <LoadingRegion label="Loading Manage" className="space-y-6">
      <PageHeader
        title="Manage"
        description="Requests, gear that's out, inventory and managers."
        status={
          <span className="flex h-control-sm items-center">
            <Skeleton className="h-3.5 w-28" />
          </span>
        }
      />
      <div aria-hidden className={TAB_LIST_CLASS}>
        {TABS.map((width, index) => (
          <span key={index} className={tabItemClass(false)}>
            <Skeleton className={cn("h-3.5", width)} />
          </span>
        ))}
      </div>
      <div className="space-y-4">
        <div aria-hidden className="flex flex-wrap items-center gap-2">
          {CHIPS.map((width, index) => (
            <Skeleton key={index} className={cn("h-control rounded-full", width)} />
          ))}
          <span className="flex h-5 items-center max-sm:w-full sm:ml-1">
            <Skeleton className="h-3 w-52" />
          </span>
        </div>
        <div className="max-lg:hidden">
          <TableSkeleton rows={5} columns={["w-2/3", "w-16", "w-1/2", "w-10", "w-24", "w-12", "w-24"]} />
        </div>
        <ListSkeleton rows={5} leading={false} className="lg:hidden" />
      </div>
    </LoadingRegion>
  );
}
