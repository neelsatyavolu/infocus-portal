import { LoadingRegion, PageHeaderSkeleton, Skeleton } from "@/components/kit/skeleton";
import { SettingsGrid, SettingsPanel } from "@/components/settings-layout";
import { ChannelCardSkeleton, ChannelGrid } from "./channel-card";

const TAB_WIDTHS = ["w-24", "w-36", "w-16", "w-28", "w-24", "w-24", "w-12"];

function SectionHeadSkeleton() {
  return (
    <div className="space-y-2">
      <Skeleton className="h-5 w-40" />
      <Skeleton className="h-3.5 w-72 max-w-full" />
    </div>
  );
}

/**
 * Settings while it loads: the title, the section tabs, and the first panels.
 * The frame repeats SettingsLayout's classes (rendering SettingsLayout here would play its
 * entrance animation twice); the panels are the real SettingsPanel and SettingsGrid.
 */
export default function Loading() {
  return (
    <LoadingRegion label="Loading settings" className="w-full">
      <div className="grid grid-cols-1 items-start gap-6">
        <div aria-hidden className="flex h-11 w-fit max-w-full items-center gap-6 overflow-hidden rounded-lg bg-fill px-4 max-md:h-12">
          {TAB_WIDTHS.map((width, index) => (
            <Skeleton key={index} className={`h-3.5 shrink-0 ${width}`} />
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
