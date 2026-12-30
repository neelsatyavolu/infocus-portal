import { LoadingRegion, PageHeaderSkeleton, PanelSkeleton } from "@/components/kit/skeleton";
import { StripSkeleton } from "../show-roles/show-skeleton";

/** The view's cards while this date's editing state loads. */
export function EditingViewSkeleton() {
  return (
    <LoadingRegion label="Loading automatic editing" className="grid items-start gap-4 @min-[55rem]:grid-cols-[minmax(0,1fr)_23rem]">
      <PanelSkeleton rows={5} />
      <PanelSkeleton rows={3} />
    </LoadingRegion>
  );
}

/** The whole Editing page before the client reads the URL: header with view switcher, show strip, cards. */
export function EditingSkeleton() {
  return (
    <div className="@container space-y-6">
      <div className="space-y-5">
        <PageHeaderSkeleton actions={1} />
        <StripSkeleton />
      </div>
      <EditingViewSkeleton />
    </div>
  );
}
