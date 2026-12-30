import { Check } from "lucide-react";
import { cn } from "@/src/lib/utils";

type StageTrackSegment = {
  key: string;
  label: string;
  state: "done" | "current" | "todo";
};

// Half a strip marks work in progress even without color, matching the stage page.
const SEGMENT_FILL: Record<StageTrackSegment["state"], string> = {
  done: "w-full bg-accent",
  current: "w-1/2 bg-accent",
  todo: "w-0"
};

/** Read-only stage bar with each segment named on hover and a spoken summary. */
export function StageTrack({ segments, className }: { segments: StageTrackSegment[]; className?: string }) {
  const done = segments.filter((segment) => segment.state === "done").length;
  const current = segments.find((segment) => segment.state === "current");
  const summary = `${done} of ${segments.length} stages done${current ? `, ${current.label} pending` : ""}`;
  return (
    <div role="img" aria-label={summary} className={cn("@container flex min-w-0 gap-1", className)}>
      {segments.map((segment) => (
        <span key={segment.key} title={segment.label} className="min-w-0 flex-1">
          <span className="block h-1.5 overflow-hidden rounded-full bg-selected">
            <span className={cn("block h-full rounded-full", SEGMENT_FILL[segment.state])} />
          </span>
          <span
            className={cn(
              "mt-1.5 hidden truncate text-xs @min-[28rem]:block",
              segment.state === "current" ? "font-medium text-foreground" : "text-muted-foreground"
            )}
          >
            {segment.label}
          </span>
        </span>
      ))}
    </div>
  );
}

export type StageToggle = {
  key: string;
  label: string;
  /** Full name for screen readers and the hover text ("Initial Cut · media linked"). */
  title: string;
  done: boolean;
};

type StageSize = "sm" | "touch";

const CELL_TEXT = "text-[13px] font-medium leading-none";
const GRID_COLUMNS = (count: number) => ({ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` });

/**
 * A done stage carries a check as well as its fill, so "done" never rests on color alone.
 * `sm` (the table) puts the check before the label; `touch` (phone rows, where the cell is too
 * narrow for both on one line) stacks it above, and not-done cells keep the same empty slot so
 * every label in a row sits on one line.
 */
function StageCellContent({ label, done, size }: { label: string; done: boolean; size: StageSize }) {
  const check = <Check aria-hidden strokeWidth={2.5} className="h-3 w-3 shrink-0 text-accent" />;
  if (size === "touch") {
    return (
      <span aria-hidden className="flex min-w-0 max-w-full flex-col items-center gap-0.5">
        {done ? check : <span className="h-3 w-3" />}
        <span className="max-w-full truncate">{label}</span>
      </span>
    );
  }
  return (
    <span aria-hidden className="flex min-w-0 max-w-full items-center justify-center gap-0.5">
      {done ? check : null}
      <span className="min-w-0 truncate">{label}</span>
    </span>
  );
}

/**
 * Five stage toggles in one strip on an equal-column grid (so a header grid can sit exactly over
 * it). Done stages are raised with a check. aria-pressed carries the state; the short label is
 * visual, the full stage name is the button's name.
 */
export function StageToggleGroup({
  stages,
  disabled = false,
  onToggle,
  size = "sm",
  ariaLabel = "Stages",
  className
}: {
  stages: StageToggle[];
  disabled?: boolean;
  onToggle: (key: string) => void;
  /** sm: table rows. touch: 44px phone rows. */
  size?: StageSize;
  /** Names the group for screen readers, e.g. "Stages for Bike lanes". */
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn(
        "grid min-w-0 gap-0.5 rounded-md bg-fill p-[3px]",
        size === "touch" ? "h-11" : "h-control-sm",
        className
      )}
      style={GRID_COLUMNS(stages.length)}
    >
      {stages.map((stage) => (
        <button
          key={stage.key}
          type="button"
          disabled={disabled}
          aria-pressed={stage.done}
          aria-label={stage.title}
          title={stage.title}
          onClick={() => onToggle(stage.key)}
          className={cn(
            "flex min-w-0 items-center justify-center rounded-[6px] px-px transition-colors focus-visible:relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
            CELL_TEXT,
            stage.done ? "bg-raised text-foreground" : "text-muted-foreground",
            disabled ? "cursor-default" : !stage.done && "hover:bg-fill hover:text-foreground"
          )}
        >
          <StageCellContent label={stage.label} done={stage.done} size={size} />
        </button>
      ))}
    </div>
  );
}

/**
 * The same five stages for viewers who can't change them: status, not a control: a
 * check beside each done stage, the rest muted text.
 * Sits on the same equal-column grid, so the totals above still line up.
 */
export function StageStatusGroup({
  stages,
  size = "sm",
  ariaLabel = "Stages",
  className
}: {
  stages: StageToggle[];
  /** sm: 28px, check before the label. touch: 36px, check above it (phone rows). */
  size?: StageSize;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <ul
      aria-label={ariaLabel}
      className={cn("grid min-w-0 gap-0.5 px-[3px]", size === "touch" ? "h-control" : "h-7", className)}
      style={GRID_COLUMNS(stages.length)}
    >
      {stages.map((stage) => {
        const state = `${stage.title}: ${stage.done ? "done" : "not done"}`;
        return (
          <li
            key={stage.key}
            title={state}
            className={cn(
              "flex min-w-0 items-center justify-center px-px",
              CELL_TEXT,
              stage.done ? "text-foreground" : "text-muted-foreground"
            )}
          >
            <span className="sr-only">{state}</span>
            <StageCellContent label={stage.label} done={stage.done} size={size} />
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Stage totals on the same equal-column grid as StageToggleGroup: label, "8/12" and a
 * thin bar, so every count sits over the stage it counts.
 */
export function StageTotals({
  totals,
  total,
  className,
  "aria-hidden": ariaHidden
}: {
  totals: Array<{ key: string; label: string; count: number }>;
  total: number;
  className?: string;
  /** Hide from screen readers when a nearby sr-only summary already says the totals. */
  "aria-hidden"?: boolean;
}) {
  return (
    <div
      aria-hidden={ariaHidden || undefined}
      className={cn("grid min-w-0 gap-0.5 px-[3px]", className)}
      style={GRID_COLUMNS(totals.length)}
    >
      {totals.map((item) => {
        const percent = total > 0 ? Math.round((item.count / total) * 100) : 0;
        return (
          <div key={item.key} className="min-w-0 px-px text-center" title={`${item.label}: ${item.count} of ${total} done`}>
            <div className={cn(CELL_TEXT, "truncate leading-tight text-muted-foreground")}>{item.label}</div>
            <div className="mt-0.5 text-[13px] tabular-nums text-foreground">
              {item.count}
              <span className="text-muted-foreground">/{total}</span>
            </div>
            <div className="mx-auto mt-1.5 h-1 w-4/5 overflow-hidden rounded-full bg-selected">
              <div className="h-full rounded-full bg-accent" style={{ width: `${percent}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
