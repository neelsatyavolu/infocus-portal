"use client";

import { usePathname } from "next/navigation";
import { Skeleton } from "@/components/kit/skeleton";
import { PageHeadSkeleton } from "@/components/package-stages/page-head-skeleton";
import GroupStageLoading from "./[rowId]/loading";
import { GroupsTilesSkeleton } from "./groups-tiles-view";

/** Groups while it loads: header, toolbar and tiles. A group's own page can pass through here too. */
export default function GroupsLoading() {
  const pathname = usePathname();
  if (pathname && pathname !== "/groups") return <GroupStageLoading />;
  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <PageHeadSkeleton eyebrow />
      <div aria-hidden className="flex flex-wrap items-center gap-2 sm:gap-3">
        <Skeleton className="h-11 w-[86px] sm:h-control sm:w-[188px]" />
        <Skeleton className="h-11 flex-1 sm:order-last sm:h-control sm:w-80 sm:flex-none" />
        <Skeleton className="h-11 w-64 max-sm:w-full sm:mr-auto sm:h-control" />
      </div>
      <GroupsTilesSkeleton />
    </div>
  );
}
