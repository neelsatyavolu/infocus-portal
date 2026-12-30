import { GradesHeaderSkeleton } from "@/components/grades/grades-skeleton";
import { LoadingRegion, Skeleton } from "@/components/kit/skeleton";
import { MembersBodySkeleton } from "./members-skeleton";

export default function MembersLoading() {
  return (
    <LoadingRegion label="Loading members" className="space-y-6">
      <GradesHeaderSkeleton>
        <div className="grid grid-cols-2 gap-2 max-sm:w-full sm:flex">
          <Skeleton className="h-control rounded-md max-sm:col-span-2 sm:w-44" />
          <Skeleton className="h-control rounded-md sm:w-[9.5rem]" />
          <Skeleton className="h-control rounded-md sm:w-[8.5rem]" />
        </div>
      </GradesHeaderSkeleton>
      <MembersBodySkeleton />
    </LoadingRegion>
  );
}
