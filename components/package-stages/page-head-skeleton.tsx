import { Skeleton } from "@/components/kit/skeleton";
import { cn } from "@/src/lib/utils";

/**
 * PageHeader while it loads, line for line: the small line above the title, the title (two lines
 * on phones for package titles), its description, and the actions, so nothing below it moves
 * when the page arrives. `PageHeaderSkeleton` in the kit is a plainer block for pages without those.
 */
export function PageHeadSkeleton({
  eyebrow = false,
  back = false,
  packageTitle = false,
  lines = 1,
  phoneLines = lines,
  actions = [],
  className
}: {
  eyebrow?: boolean;
  /** The small line is a back link: a 44px target on phones. */
  back?: boolean;
  packageTitle?: boolean;
  lines?: number;
  phoneLines?: number;
  actions?: ("icon" | "button")[];
  className?: string;
}) {
  return (
    <div aria-hidden className={cn("flex flex-wrap items-end gap-x-6 gap-y-4", className)}>
      <div className="min-w-0 flex-[1_1_320px]">
        {eyebrow ? (
          <div className={cn("mb-1 flex h-[18px] items-center", back && "max-sm:h-11")}>
            <Skeleton className="h-3 w-28" />
          </div>
        ) : null}
        <div className={cn("flex h-[30px] items-center sm:h-[35px]", packageTitle && "max-sm:h-[60px]")}>
          <Skeleton className={cn("h-7 w-64 max-w-full", packageTitle && "max-sm:h-12")} />
        </div>
        <div className="mt-1.5">
          {Array.from({ length: Math.max(lines, phoneLines) }, (_, index) => (
            <div
              key={index}
              className={cn("flex h-[22.5px] items-center", index >= lines && "sm:hidden", index >= phoneLines && "max-sm:hidden")}
            >
              <Skeleton className={cn("h-3.5 max-w-full", index % 2 ? "w-56" : "w-80")} />
            </div>
          ))}
        </div>
      </div>
      {actions.length > 0 ? (
        <div className="flex gap-2 max-sm:w-full">
          {actions.map((action, index) => (
            <Skeleton
              key={index}
              className={cn("h-11 sm:h-control", action === "icon" ? "w-11 sm:w-[38px]" : "w-36 max-sm:flex-1")}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
