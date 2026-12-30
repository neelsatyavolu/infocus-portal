"use client";

import { useId } from "react";
import { ArrowLeft, Save, Send } from "lucide-react";
import { Alert } from "@/components/kit/alert";
import { EmptyState } from "@/components/kit/empty-state";
import { cycleLabel } from "@/components/kit/format";
import { Sheet } from "@/components/kit/sheet";
import { Skeleton } from "@/components/kit/skeleton";
import { Spinner } from "@/components/kit/spinner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useClassPolicy } from "@/components/class-policy-provider";
import { MAX_TEAMWORK_POINTS } from "@/src/lib/package-grades";
import { Unfold } from "@/components/kit/motion";
import { cn } from "@/src/lib/utils";
import {
  MAX_FEEDBACK_LENGTH,
  normalizeQuickGradePoints,
  quickGradePersonLabel,
  type QuickGradeRow
} from "@/components/review/quick-grades";
import type { QuickGradesState } from "@/components/review/use-quick-grades";

const LABEL_CLASS = "text-[13px] font-medium leading-tight text-muted-foreground";
const NUMBER_INPUT_CLASS = "h-control px-2 text-right tabular-nums";

/** "Cycle 3", plus the project's own name when it says more than that. */
function cycleTitle(cycleNumber: number | null, projectName: string) {
  const cycle = cycleNumber ? cycleLabel(cycleNumber) : "Cycle unavailable";
  return projectName === cycle ? cycle : `${cycle} · ${projectName}`;
}

function showFooter(state: QuickGradesState, peopleCount: number) {
  return Boolean(state.cycleNumber) && !state.loading && peopleCount > 0;
}

function GradeRow({ row, state }: { row: QuickGradeRow; state: QuickGradesState }) {
  const maxEffort = useClassPolicy().grading.packages.finalCutPoints;
  const name = quickGradePersonLabel(row);
  const editorOpen = state.feedbackEditorUserId === row.userId && !row.disabled;
  const inputsDisabled = row.disabled || state.saving;
  const editorId = `quick-grade-feedback-${row.userId}`;

  return (
    <li className="rounded-lg bg-well p-3">
      <div className="flex min-h-8 min-w-0 items-center gap-2">
        <span className={cn("min-w-0 truncate text-sm font-medium", row.disabled ? "text-muted-foreground" : "text-foreground")}>
          {name}
        </span>
        <span className="flex-1" />
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0"
          disabled={inputsDisabled}
          aria-expanded={editorOpen}
          aria-controls={editorId}
          onClick={() => state.setFeedbackEditorUserId(editorOpen ? null : row.userId)}
        >
          {row.feedback.trim() ? "Edit feedback" : "Add feedback"}
        </Button>
      </div>
      {row.disabled ? <p className="text-xs text-muted-foreground">{row.disabledReason}</p> : null}
      <div className="mt-2.5 grid grid-cols-2 gap-2">
        <Input
          type="number"
          min={0}
          max={maxEffort}
          step={1}
          inputMode="numeric"
          aria-label={`Effort for ${name} (out of ${maxEffort})`}
          value={row.effortPoints ?? ""}
          disabled={inputsDisabled}
          onChange={(event) =>
            state.updateRow(row.userId, { effortPoints: normalizeQuickGradePoints(event.target.value, maxEffort) })
          }
          className={NUMBER_INPUT_CLASS}
        />
        <Input
          type="number"
          min={0}
          max={MAX_TEAMWORK_POINTS}
          step={1}
          inputMode="numeric"
          aria-label={`Teamwork for ${name} (out of ${MAX_TEAMWORK_POINTS})`}
          value={row.teamworkPoints ?? ""}
          disabled={inputsDisabled}
          onChange={(event) =>
            state.updateRow(row.userId, {
              teamworkPoints: normalizeQuickGradePoints(event.target.value, MAX_TEAMWORK_POINTS)
            })
          }
          className={NUMBER_INPUT_CLASS}
        />
      </div>
      <Unfold id={editorId} open={editorOpen} className="space-y-2 pt-3">
          <Textarea
            value={row.feedback}
            onChange={(event) => state.updateRow(row.userId, { feedback: event.target.value.slice(0, MAX_FEEDBACK_LENGTH) })}
            disabled={state.saving}
            rows={4}
            aria-label={`Feedback for ${name}`}
            placeholder="Add feedback for this student..."
            className="min-h-24 resize-y"
          />
          <div className="flex items-center gap-2">
            <span className="text-xs tabular-nums text-muted-foreground">
              {row.feedback.length}/{MAX_FEEDBACK_LENGTH}
            </span>
            <span className="flex-1" />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={state.saving}
              onClick={() => state.updateRow(row.userId, { feedback: "" })}
            >
              Clear
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => state.setFeedbackEditorUserId(null)}>
              Done
            </Button>
          </div>
      </Unfold>
    </li>
  );
}

/** The grade rows (or the no-cycle / loading / nobody-assigned state). */
export function QuickGradesBody({ state, peopleCount }: { state: QuickGradesState; peopleCount: number }) {
  const maxEffort = useClassPolicy().grading.packages.finalCutPoints;
  if (!state.cycleNumber) {
    return (
      <Alert tone="warning" compact>
        Name the project <span className="font-medium">Cycle 3</span> (with its cycle’s number) to load grades.
      </Alert>
    );
  }
  if (state.loading) {
    return (
      <div role="status" aria-label="Loading grades…" className="space-y-2">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="space-y-2.5 rounded-lg bg-well p-3">
            <Skeleton className="h-4 w-1/2" />
            <div className="grid grid-cols-2 gap-2">
              <Skeleton className="h-control rounded-md" />
              <Skeleton className="h-control rounded-md" />
            </div>
          </div>
        ))}
      </div>
    );
  }
  if (peopleCount === 0) {
    return <EmptyState size="inline" title="No people are assigned to this video." className="px-0" />;
  }
  // Loading failed: the footer says why.
  if (state.rows.length === 0) return null;
  return (
    <div className="space-y-2">
      <div aria-hidden className="grid grid-cols-2 gap-2 px-3">
        <span className={cn(LABEL_CLASS, "text-right")}>Effort /{maxEffort}</span>
        <span className={cn(LABEL_CLASS, "text-right")}>Teamwork /{MAX_TEAMWORK_POINTS}</span>
      </div>
      <ul className="space-y-2">
        {state.rows.map((row) => (
          <GradeRow key={row.userId} row={row} state={state} />
        ))}
      </ul>
    </div>
  );
}

/**
 * Turned in (for everyone), Publish all and Save assigned, the revision deadline and the result.
 * Save assigned is the filled button unless the page already shows one (`primary={false}`).
 */
export function QuickGradesFooter({
  state,
  primary = true,
  className
}: {
  state: QuickGradesState;
  primary?: boolean;
  className?: string;
}) {
  const dateId = useId();
  const disabled = state.saving || state.loading || !state.cycleNumber;
  return (
    <div className={cn("w-full space-y-2", className)}>
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={dateId} className={LABEL_CLASS}>
          Turned in
        </label>
        <Input
          id={dateId}
          type="date"
          value={state.sharedTurnedInDate}
          disabled={disabled}
          aria-describedby={`${dateId}-hint`}
          onChange={(event) => state.setSharedTurnedInDate(event.target.value)}
          className="h-control w-auto"
        />
        <span id={`${dateId}-hint`} className="text-xs text-muted-foreground">
          Applies to everyone
        </span>
        <span className="flex-1" />
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" disabled={disabled} onClick={() => void state.publish()}>
            {state.saving ? <Spinner /> : <Send aria-hidden />}
            Publish all
          </Button>
          <Button type="button" variant={primary ? "default" : "secondary"} disabled={disabled} onClick={() => void state.save()}>
            {state.saving ? <Spinner /> : <Save aria-hidden />}
            Save assigned
          </Button>
        </div>
      </div>
      {state.revisionDeadlineLabel ? (
        <p className="text-xs text-muted-foreground">Latest revision by: {state.revisionDeadlineLabel}</p>
      ) : null}
      <p aria-live="polite" className={cn("text-xs text-muted-foreground", !state.message && "sr-only")}>
        {state.message}
      </p>
    </div>
  );
}

/**
 * Quick grades in the comments panel's place (desktop split), so the Final Cut stays in view and
 * keeps playing while the EP grades. Non-modal. "Back to comments" (or Grades again) returns to
 * the comments; the rows, date and feedback stay as they were.
 */
export function QuickGradesPanel({
  state,
  projectName,
  peopleCount,
  primary,
  id,
  className
}: {
  state: QuickGradesState;
  projectName: string;
  peopleCount: number;
  /** False when the header already has the page's filled button. */
  primary: boolean;
  id?: string;
  className?: string;
}) {
  return (
    <section id={id} aria-label="Quick grades" className={cn("flex min-h-0 flex-col rounded-xl bg-card", className)}>
      <div className="shrink-0 px-4 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          <h2 className="flex min-h-8 items-center gap-2 whitespace-nowrap text-[17px] font-semibold text-foreground">
            Quick grades
            {state.loading ? <Spinner label="Loading grades" /> : null}
          </h2>
          <Button type="button" variant="ghost" size="sm" className="-mx-3 shrink-0" onClick={state.close}>
            <ArrowLeft aria-hidden />
            Back to comments
          </Button>
        </div>
        <p className="break-words text-[13px] text-muted-foreground">
          {cycleTitle(state.cycleNumber, projectName)}
        </p>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3">
        <QuickGradesBody state={state} peopleCount={peopleCount} />
      </div>
      {showFooter(state, peopleCount) ? (
        <div className="shrink-0 px-4 pb-4 pt-1">
          <QuickGradesFooter state={state} primary={primary} />
        </div>
      ) : null}
    </section>
  );
}

/** Quick grades below the split layout: a bottom sheet on phones, a side drawer on tablets. */
export function QuickGradesSheet({
  state,
  projectName,
  peopleCount
}: {
  state: QuickGradesState;
  projectName: string;
  peopleCount: number;
}) {
  return (
    <Sheet
      open={state.open}
      onOpenChange={(next) => (next ? state.show() : state.close())}
      title={
        <span className="flex items-center gap-2">
          Quick grades
          {state.loading ? <Spinner label="Loading grades" /> : null}
        </span>
      }
      description={cycleTitle(state.cycleNumber, projectName)}
      width="lg"
      footer={showFooter(state, peopleCount) ? <QuickGradesFooter state={state} className="h-auto!" /> : undefined}
    >
      <QuickGradesBody state={state} peopleCount={peopleCount} />
    </Sheet>
  );
}
