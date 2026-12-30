import { LoadingRegion, Skeleton, SkeletonText } from "@/components/kit/skeleton";
import { PageHeadSkeleton } from "@/components/package-stages/page-head-skeleton";

/** The cycle guide while it loads: header, the phone's jump links, then the two columns of text. */
export default function InformationLoading() {
  return (
    <LoadingRegion label="Loading the cycle guide" className="space-y-6">
      <PageHeadSkeleton phoneLines={2} />
      <Skeleton className="h-11 w-full rounded-full xl:hidden" />
      <div aria-hidden className="grid gap-4 xl:grid-cols-2">
        {[0, 1].map((column) => (
          <div key={column} className="space-y-6 rounded-xl bg-card p-4 md:p-6">
            <Skeleton className="h-5 w-40" />
            {[0, 1, 2, 3].map((block) => (
              <SkeletonText key={block} lines={5} />
            ))}
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}
