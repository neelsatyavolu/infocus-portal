"use client";

import { usePathname } from "next/navigation";
import { Skeleton } from "@/components/kit/skeleton";
import { PageHeadSkeleton } from "@/components/package-stages/page-head-skeleton";
import { StageWorkspaceSkeleton } from "@/components/package-stages/stage-states";

/**
 * Shaped like a group's stage page, so a stage switch or J/K shows the page's own outline: the
 * header with the stepper, the five stage cells, Initial Cut's approval row on its routes, then
 * the decision bar and the work beside the feedback column (the stage skeleton every stage
 * shares, which also announces the loading state).
 */
export default function GroupStageLoading() {
  const pathname = usePathname();
  const initial = /\/initial-stage-[123]$/.test(pathname ?? "");
  return (
    <div className="grid w-full min-w-0 grid-cols-1 items-start gap-6 xl:grid-cols-[11rem_minmax(0,1fr)] xl:grid-rows-[auto_1fr]">
      <PageHeadSkeleton eyebrow back packageTitle lines={2} phoneLines={3} className="xl:col-start-2" />
      <div
        aria-hidden
        className="grid min-w-0 grid-cols-5 gap-1 rounded-xl bg-card p-1.5 xl:col-start-1 xl:mt-2 xl:row-span-2 xl:row-start-1 xl:grid-cols-1"
      >
        {Array.from({ length: 5 }, (_, index) => (
          <div key={index} className="flex min-h-[60px] min-w-0 flex-col justify-center gap-2 px-1 sm:px-3">
            <Skeleton className="h-3.5 w-full max-w-24" />
            <Skeleton className="h-3 w-2/3 max-w-16 max-sm:hidden" />
          </div>
        ))}
      </div>
      <div className="min-w-0 space-y-4 xl:col-start-2">
        {initial ? <Skeleton className="h-control w-80 max-w-full rounded-md" /> : null}
        <StageWorkspaceSkeleton embedded />
      </div>
    </div>
  );
}
