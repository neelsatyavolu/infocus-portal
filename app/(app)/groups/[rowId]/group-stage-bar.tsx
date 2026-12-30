import Link from "next/link";
import { AlertTriangle, Check, Circle, CircleDot, Clock, Lock, type LucideIcon } from "lucide-react";
import { LensRing } from "@/components/kit/lens-ring";
import { StatusDot } from "@/components/kit/status-tag";
import { toneTextClass, type StatusTone } from "@/components/kit/tone";
import { usePageGlide } from "@/components/package-stages/use-page-glide";
import { stageStatusTone } from "@/components/package-stages/stage-status";
import { CYCLE_STAGE_STATUS_LABELS, type CycleStageStatus } from "@/src/lib/package-stage-status";
import { cn } from "@/src/lib/utils";
import type { ApprovalStep, StageCell, StageCellKey, StepState } from "./stage-bar-model";

/** The same icons and word colors as the student stage bar (PackageStageNav): one language. */
const STATUS_ICON: Partial<Record<CycleStageStatus, LucideIcon>> = {
  approved: Check,
  "stage-1-approved": Check,
  queued: Check,
  "needs-revisions": AlertTriangle,
  submitted: Clock,
  "stage-2": Clock,
  "stage-3": Clock,
  locked: Lock
};

function wordTone(status: CycleStageStatus): StatusTone {
  if (status === "submitted") return "warning";
  if (status === "pending" || status === "locked") return "muted";
  return stageStatusTone(status);
}

const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";

const STEP_SR: Record<StepState, string> = {
  done: "approved",
  current: "in progress",
  upcoming: "not started"
};

/** How far the ring closes: a third per approved Initial Cut stage, half a share while one is in progress. */
function ringValue(segments: StepState[]) {
  const share = segments.reduce((sum, state) => sum + (state === "done" ? 1 : state === "current" ? 0.5 : 0), 0);
  return share / segments.length;
}

function segmentsLabel(segments: StepState[]) {
  return segments.length > 1
    ? `, ${segments.map((state, index) => `Stage ${index + 1} ${STEP_SR[state]}`).join(", ")}`
    : "";
}

/**
 * One stage, laid out like the student's PackageStageNav: a status mark (or the lens ring, closed
 * by how far the stage is) and the stage name, with its status word and date under them. Phones
 * stack the mark over a short name and keep the word for screen readers. A dot says it changed
 * since this viewer last opened it.
 */
function StageCellLink({ cell, changed }: { cell: StageCell; changed: boolean }) {
  const reviewing = cell.key === "initial" && (cell.status === "stage-2" || cell.status === "stage-3");
  const Icon = cell.status && !reviewing ? STATUS_ICON[cell.status] : undefined;
  const word = cell.status ? CYCLE_STAGE_STATUS_LABELS[cell.status] : null;
  const tone = cell.status ? toneTextClass(wordTone(cell.status)) : undefined;
  return (
    <Link
      href={cell.href as never}
      aria-current={cell.active ? "page" : undefined}
      title={cell.title ?? (word ? `${cell.label} · ${word}` : cell.label)}
      className={cn(
        "relative flex h-full min-h-[60px] min-w-0 flex-col justify-center gap-1.5 rounded-md px-1 py-2.5 transition-colors sm:px-3",
        FOCUS,
        !cell.active && "hover:bg-well"
      )}
    >
      <span className="flex min-w-0 items-center gap-2 max-sm:flex-col max-sm:gap-1.5">
        {Icon ? (
          <Icon aria-hidden className={cn("size-3.5 shrink-0", tone)} />
        ) : (
          <LensRing
            value={ringValue(cell.segments)}
            className={cn("size-3.5", cell.pending ? "text-accent" : "text-muted-foreground")}
          />
        )}
        <span
          className={cn(
            "min-w-0 text-[13px] font-medium max-sm:max-w-full max-sm:truncate sm:flex-1 sm:text-sm",
            cell.dimmed && !cell.active ? "text-muted-foreground" : "text-foreground"
          )}
        >
          <span className="sm:hidden">{cell.shortLabel}</span>
          <span className="hidden sm:inline">{cell.label}</span>
          <span className="sr-only">{segmentsLabel(cell.segments)}</span>
        </span>
        {changed && !cell.active ? (
          <StatusDot tone="new" label="Changed since your last visit" className="max-sm:absolute max-sm:right-2 max-sm:top-2" />
        ) : null}
      </span>
      {word || cell.meta ? (
        <span className="hidden pl-[22px] text-[13px] leading-snug text-muted-foreground sm:block">
          {word}
          {cell.meta ? <span className="hidden xl:block">{cell.meta}</span> : null}
        </span>
      ) : null}
      {word ? <span className="sr-only sm:hidden">{word}</span> : null}
      {cell.pending ? <span className="sr-only">, where work waits</span> : null}
    </Link>
  );
}

/**
 * A group's five stages with their status (the "did anything happen" bar). Every stage stays a
 * link, whatever the progress; Initial Cut's ring closes a third for each approval stage.
 */
export function GroupStageBar({
  cells,
  changed
}: {
  cells: StageCell[];
  /** Stages that changed since this viewer last opened them. */
  changed: ReadonlySet<StageCellKey>;
}) {
  const strip = usePageGlide<HTMLOListElement>("group-stages");
  return (
    <nav aria-label="Stages" className="min-w-0 xl:sticky xl:col-start-1 xl:row-span-2 xl:row-start-1 xl:top-[calc(var(--app-header-h,0px)+2rem)] xl:max-h-[calc(100dvh-var(--app-header-h,0px)-6rem)] xl:overflow-y-auto">
      <ol ref={strip} className="glide grid grid-cols-5 gap-1 rounded-xl bg-card p-1.5 xl:grid-cols-1">
        {cells.map((cell) => (
          <li key={cell.key} data-on={cell.active ? "" : undefined} className="min-w-0 rounded-md">
            <StageCellLink cell={cell} changed={changed.has(cell.key)} />
          </li>
        ))}
      </ol>
    </nav>
  );
}

function StepMark({ step }: { step: ApprovalStep }) {
  if (step.status === "needs-revisions") {
    return <AlertTriangle aria-hidden className={cn("h-4 w-4 shrink-0", toneTextClass("danger"))} />;
  }
  if (step.state === "done") return <Check aria-hidden className="h-4 w-4 shrink-0 text-accent" />;
  if (step.state === "current") return <CircleDot aria-hidden className="h-4 w-4 shrink-0 text-accent" />;
  return <Circle aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" />;
}

/**
 * Initial Cut's approval chain (Stage 1 producer → Stage 2 adviser → Stage 3 executives) as a
 * second-level strip: a check when approved, a dot while in progress, a warning when sent back
 * (the decision bar below names the status).
 */
export function ApprovalPath({ steps }: { steps: ApprovalStep[] }) {
  const strip = usePageGlide<HTMLOListElement>("approval-path");
  return (
    // Sized by its own width (container query): role names show from 40rem, dates from 54rem, so
    // the steps never squeeze into each other.
    <nav aria-label="Initial Cut approval stages" className="@container flex w-full min-w-0">
      <ol ref={strip} className="glide flex h-control max-w-full items-stretch overflow-x-auto rounded-md bg-fill p-[3px] [--glide-bg:var(--raised)] [scrollbar-width:none] max-sm:w-full [&::-webkit-scrollbar]:hidden">
        {steps.map((step) => (
          <li key={step.key} data-on={step.active ? "" : undefined} className="flex shrink-0 rounded-[6px] max-sm:flex-1 max-sm:shrink">
            <Link
              href={step.href as never}
              aria-current={step.active ? "page" : undefined}
              title={`Stage ${step.number} · ${step.role}${step.meta ? ` · ${step.meta}` : ""}`}
              className={cn(
                "inline-flex h-full min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[6px] px-3 text-sm transition-colors",
                FOCUS,
                step.active ? "font-medium text-foreground" : "text-subtle hover:text-foreground"
              )}
            >
              <StepMark step={step} />
              <span>Stage {step.number}</span>{" "}
              <span className="sr-only font-normal text-muted-foreground @[40rem]:not-sr-only">{step.role}</span>
              <span className="sr-only">
                {`, ${STEP_SR[step.state]}`}
                {step.status ? `, ${CYCLE_STAGE_STATUS_LABELS[step.status]}` : ""}
              </span>
              {step.meta ? (
                <span className="hidden text-[13px] font-normal text-muted-foreground @[54rem]:inline">{step.meta}</span>
              ) : null}
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}
