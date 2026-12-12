import { LoadingRegion, PageHeaderSkeleton, PanelSkeleton, Skeleton } from "@/components/kit/skeleton";

/** The view's cards while this date's editing state loads. */
export function EditingViewSkeleton() {
  return (
    <LoadingRegion label="Loading automatic editing" className="grid items-start gap-6 @min-[55rem]:grid-cols-[minmax(0,1fr)_23rem]">
      <PanelSkeleton rows={5} />
      <PanelSkeleton rows={3} />
    </LoadingRegion>
  );
}

/** The whole Editing page before the client reads the URL: header with view switcher, show strip, cards. */
export function EditingSkeleton() {
  return (
    <div className="@container space-y-6">
      <PageHeaderSkeleton actions={1} />
      <div aria-hidden className="grid auto-cols-[minmax(8rem,1fr)] grid-flow-col overflow-hidden">
        {Array.from({ length: 8 }, (_, index) => (
          <Skeleton key={index} className="h-20" />
        ))}
      </div>
      <EditingViewSkeleton />
    </div>
  );
}
