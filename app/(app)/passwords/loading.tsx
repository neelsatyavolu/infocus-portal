import { LoadingRegion, PageHeaderSkeleton } from "@/components/kit/skeleton";
import { VaultPanelSkeleton } from "./vault-skeleton";

export default function Loading() {
  return (
    <LoadingRegion label="Loading passwords" className="space-y-6">
      <PageHeaderSkeleton actions={2} />
      <VaultPanelSkeleton />
    </LoadingRegion>
  );
}
