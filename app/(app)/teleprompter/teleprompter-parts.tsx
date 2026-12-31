import type { ReactNode } from "react";
import { AlertTriangle } from "lucide-react";
import { StatusDot, StatusTag } from "@/components/kit/status-tag";
import { cn } from "@/src/lib/utils";
import type { DocStatus } from "./teleprompter-model";

/** Every pane header (Scripts, the script toolbar, Rundown) is h-16, so their first rows line up. */
export const PANE_HEADER_HEIGHT = "h-16";

/** Sticky panes sit right under the host's sticky top bar (AppShell or TeleprompterShell). */
export const STICKY_TOP = "top-[var(--app-header-h,0px)]";

/** A pane title bar: label, optional count, right-aligned actions. */
export function PaneHeader({
  label,
  count,
  actions,
  className
}: {
  label: ReactNode;
  count?: number;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex shrink-0 items-center gap-2 px-4", PANE_HEADER_HEIGHT, className)}>
      <p className="flex min-w-0 flex-1 items-baseline gap-2 text-[15px] font-semibold text-foreground">
        <span className="truncate">{label}</span>
        {count !== undefined ? (
          <span className="text-[13px] font-normal text-muted-foreground">{count}</span>
        ) : null}
      </p>
      {actions ? <div className="flex shrink-0 items-center gap-1">{actions}</div> : null}
    </div>
  );
}

/** A 2px determinate bar pinned to the bottom edge of a header row, so progress never pushes content down. */
export function ProgressEdge({ value, label }: { value: number; label: string }) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={clamped}
      className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 overflow-hidden"
    >
      <div className="size-full bg-accent transition-[translate] duration-[420ms] ease-[var(--unfold)]" style={{ translate: `${clamped - 100}%` }} />
    </div>
  );
}

/** "Reformatting nn%" as a tag, the same size as the tags beside it. */
export function ReformattingTag({ progress }: { progress: number }) {
  return (
    <StatusTag tone="neutral" size="sm" spinner title="Reformatting">
      Reformatting <span className="tabular-nums">{Math.round(progress)}%</span>
    </StatusTag>
  );
}

export function DocStatusTag({ status, size = "md" }: { status: DocStatus; size?: "sm" | "md" }) {
  return (
    <StatusTag tone={status.tone} size={size}>
      {status.label}
    </StatusTag>
  );
}

/** A compact second status: a warning icon and a count ("2"), with the words for screen readers. */
export function ToFillCount({ count }: { count: number }) {
  if (count < 1) {
    return null;
  }
  const words = `${count} ${count === 1 ? "section" : "sections"} to fill`;
  return (
    <span title={words} className="inline-flex shrink-0 items-center gap-0.5 text-warning">
      <AlertTriangle className="h-3 w-3" aria-hidden />
      <span aria-hidden className="text-xs">
        {count}
      </span>
      <span className="sr-only">{words}</span>
    </span>
  );
}

/** "Updated since your last visit": the green new-item dot plus the age. */
export function UpdatedMark({ age, className }: { age: string; className?: string }) {
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1.5", className)} title="Updated since your last visit">
      <StatusDot tone="new" size={6} />
      <span className="sr-only">Updated since your last visit,</span>
      {age ? <span className="text-xs text-accent">{age}</span> : null}
    </span>
  );
}
