import { CardGridSkeleton, LoadingRegion, PageHeaderSkeleton, Skeleton } from "@/components/kit/skeleton";

/** A page nobody outlined: the header, a row of equal cards and one wide block. */
export default function AppLoading() {
  return (
    <LoadingRegion label="Loading" className="space-y-6">
      <PageHeaderSkeleton actions={1} />
      <CardGridSkeleton count={3} className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" itemClassName="h-40 rounded-xl" />
      <Skeleton className="h-56 w-full rounded-xl" />
    </LoadingRegion>
  );
}
