import { LoadingRegion, PageHeaderSkeleton, Skeleton } from "@/components/kit/skeleton";
import { SettingsGrid, SettingsPanel } from "@/components/settings-layout";
import { ChannelCardSkeleton, ChannelGrid } from "./channel-card";

const RAIL_WIDTHS = ["w-24", "w-36", "w-16", "w-28", "w-24", "w-24", "w-12"];

function SectionHeadSkeleton() {
  return (
    <div className="space-y-2">
      <Skeleton className="h-5 w-40" />
      <Skeleton className="h-3.5 w-72 max-w-full" />
    </div>
  );
}

/**
 * Settings while it loads: the title, the section rail (a strip on phones), and the first panels.
 * The frame repeats SettingsLayout's classes (rendering SettingsLayout here would play its
 * entrance animation twice); the panels are the real SettingsPanel and SettingsGrid.
 */
export default function Loading() {
  return (
    <LoadingRegion label="Loading settings" className="w-full">
      <div className="grid items-start gap-6 xl:grid-cols-[15rem_minmax(0,1fr)]">
        <div aria-hidden className="flex h-11 items-center gap-6 overflow-hidden rounded-lg bg-fill px-4 xl:hidden">
          {RAIL_WIDTHS.map((width, index) => (
            <Skeleton key={index} className={`h-3.5 shrink-0 ${width}`} />
          ))}
        </div>
        <div aria-hidden className="hidden space-y-0.5 xl:block">
          {RAIL_WIDTHS.map((width, index) => (
            <div key={index} className="flex h-9 items-center px-2.5">
              <Skeleton className={`h-3.5 ${width}`} />
            </div>
          ))}
        </div>
        <div className="@container min-w-0 space-y-12">
          <PageHeaderSkeleton actions={0} />
          <div className="space-y-4">
            <SectionHeadSkeleton />
            <ChannelGrid>
              <ChannelCardSkeleton />
              <ChannelCardSkeleton />
            </ChannelGrid>
          </div>
          <div className="space-y-4">
            <SectionHeadSkeleton />
            <SettingsPanel>
              <SettingsGrid>
                {Array.from({ length: 4 }, (_, index) => (
                  <div key={index} aria-hidden className="flex min-h-16 items-center justify-between gap-4 px-4 py-4 md:px-6">
                    <Skeleton className="h-3.5 w-32" />
                    <Skeleton className="h-control w-28 rounded-md" />
                  </div>
                ))}
              </SettingsGrid>
            </SettingsPanel>
          </div>
        </div>
      </div>
    </LoadingRegion>
  );
}
