import { useId, type ReactNode } from "react";
import { LoadingRegion, Skeleton } from "@/components/kit/skeleton";
import { cn } from "@/src/lib/utils";

/** Put sections inside this: space between them, no lines. */
export const INSPECTOR_BODY_CLASS = "grid min-w-0 gap-8";
/** The fields card; the phone action bar's jump button scrolls here. */
export const FIELDS_ID = "story-fields";

/**
 * The fields card beside the preview. It is a size container, so fields pair up by the card's
 * width (`@min-[30rem]:`) rather than the window's.
 */
export function InspectorCard({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <section
      id={FIELDS_ID}
      aria-label="Story text and photos"
      className={cn("@container min-w-0 scroll-mt-20 rounded-xl bg-card p-4 md:p-6", className)}
    >
      {children}
    </section>
  );
}

/**
 * One block of the inspector: a title, an optional count and status tag right
 * after it, optional actions (h-8 from md) on the right, then the fields. The header wraps, so
 * actions drop under the title in a narrow card instead of running past its edge (as kit
 * PanelSection does).
 */
export function InspectorSection({
  title,
  count,
  tag,
  actions,
  id,
  className,
  children
}: {
  title: ReactNode;
  /** Count after the title ("12", "3 / 60"). */
  count?: ReactNode;
  /** A StatusTag or CountBadge. */
  tag?: ReactNode;
  actions?: ReactNode;
  id?: string;
  className?: string;
  children?: ReactNode;
}) {
  const headingId = useId();
  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className={cn("grid min-w-0 scroll-mt-20 gap-4", className)}
    >
      <div className="flex min-h-8 min-w-0 flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <h3 id={headingId} className={"shrink-0 text-base font-semibold leading-snug text-foreground"}>{title}</h3>
          {count != null ? <span className="text-[13px] tabular-nums text-muted-foreground">{count}</span> : null}
          {tag}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      {children}
    </section>
  );
}

function FieldSkeleton({ tall = false }: { tall?: boolean }) {
  return (
    <div className="grid gap-1.5">
      <Skeleton className="h-3 w-24" />
      <Skeleton className={cn("w-full rounded-md", tall ? "h-20" : "h-control")} />
    </div>
  );
}

/** Page-shaped placeholder for the inspector: before drafts load, and while a show loads. */
export function InspectorSkeleton({ label = "Loading", note, bars = 0 }: { label?: string; note?: string; bars?: number }) {
  return (
    <LoadingRegion label={label} className="grid gap-4">
      {Array.from({ length: bars }, (_, index) => (
        <Skeleton key={index} className="h-control w-full rounded-md" />
      ))}
      <FieldSkeleton />
      <FieldSkeleton tall />
      <FieldSkeleton />
      {note ? <p className="text-sm text-muted-foreground">{note}</p> : null}
    </LoadingRegion>
  );
}
