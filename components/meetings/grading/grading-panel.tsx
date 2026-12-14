"use client";

import { ChevronLeft, ChevronRight, ListOrdered } from "lucide-react";
import { ErrorState } from "@/components/kit/empty-state";
import { LoadingRegion, Skeleton } from "@/components/kit/skeleton";
import { StatusTag } from "@/components/kit/status-tag";
import { Button } from "@/components/ui/button";
import { FinalCutGradeCard } from "@/components/package-cycle/final-cut-grade-card";
import { useFinalCutSaves } from "@/components/package-stages/use-final-cut-saves";
import type { MeetingGradingItem } from "@/src/lib/meetings/types";
import { SidePanel } from "../call/side-panel";
import { LiveFeedbackCard } from "./live-feedback-card";
import type { GradingSession } from "./use-grading-session";

const CAPS = "text-[11px] font-medium uppercase tracking-[0.11em] text-muted-foreground";

function PanelSkeleton() {
  return (
    <LoadingRegion label="Loading the grades">
      <div aria-hidden className="space-y-4 p-4">
        <Skeleton className="h-3 w-1/3" />
        <Skeleton className="h-5 w-2/3" />
        <Skeleton className="h-36 w-full rounded-md" />
        <Skeleton className="h-64 w-full rounded-md" />
      </div>
    </LoadingRegion>
  );
}

/** Previous / place in the queue / Next. Moving plays that package's newest Final Cut for everyone. */
function QueueNav({
  session,
  onGo,
  onOpenQueue
}: {
  session: GradingSession;
  onGo: (item: MeetingGradingItem) => void;
  onOpenQueue: () => void;
}) {
  const left = session.queue?.length ?? 0;
  const place =
    session.queue === null
      ? "Loading queue…"
      : session.position !== null
        ? `${session.position} of ${left}`
        : left > 0
          ? `${left} still to grade`
          : "Queue done";
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
      <Button
        type="button"
        variant="outline"
        className="justify-self-start"
        disabled={!session.previous}
        onClick={() => session.previous && onGo(session.previous)}
      >
        <ChevronLeft aria-hidden />
        Previous
      </Button>
      <button
        type="button"
        onClick={onOpenQueue}
        className="inline-flex h-9 items-center gap-1.5 rounded-md px-2 font-mono text-xs tabular-nums text-muted-foreground hover:bg-[var(--ink-3)] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-green)]"
        aria-label={`${place}. Open the grading queue`}
      >
        <ListOrdered className="h-3.5 w-3.5" aria-hidden />
        {place}
      </button>
      <Button
        type="button"
        variant={session.load?.pkg.grade.complete ? "default" : "outline"}
        className="justify-self-end"
        disabled={!session.next}
        onClick={() => session.next && onGo(session.next)}
      >
        Next
        <ChevronRight aria-hidden />
      </Button>
    </div>
  );
}

/**
 * The grading session's panel beside the stage: which package is playing, the group feedback
 * everyone types together, then each exec's own member scores (rubric optional), the same card as
 * the Final Cut window. Save my scores, Save feedback and Publish grades use that window's routes.
 */
export function GradingPanel({
  session,
  mobile,
  onClose,
  onGo,
  onOpenQueue
}: {
  session: GradingSession;
  mobile: boolean;
  onClose: () => void;
  onGo: (item: MeetingGradingItem) => void;
  onOpenQueue: () => void;
}) {
  const pkg = session.load?.pkg ?? null;
  const saves = useFinalCutSaves({ rowId: pkg?.rowId ?? null, reload: session.reload });
  const scorable = pkg?.grade.members.filter((member) => !member.locked) ?? [];
  const mineDone = scorable.length > 0 && scorable.every((member) => member.myQuality !== null && member.myEffort !== null);

  return (
    <SidePanel
      title="Grading"
      mobile={mobile}
      wide
      onClose={onClose}
      footer={<QueueNav session={session} onGo={onGo} onOpenQueue={onOpenQueue} />}
    >
      {!pkg ? (
        session.error ? (
          <ErrorState title="Couldn't load the grades" message={session.error} onRetry={() => void session.reload()} />
        ) : (
          <PanelSkeleton />
        )
      ) : (
        <div className="space-y-4 p-4">
          <header className="min-w-0 space-y-1">
            <p className={CAPS}>Cycle {pkg.cycleNumber} · Final Cut</p>
            <div className="flex min-w-0 items-start justify-between gap-3">
              <h2 className="min-w-0 text-base font-semibold leading-snug text-foreground">{pkg.topic}</h2>
              {pkg.grade.canGrade ? (
                <StatusTag tone={mineDone ? "success" : "warn"} className="shrink-0">
                  {mineDone ? "You scored" : "Your scores needed"}
                </StatusTag>
              ) : null}
            </div>
            {pkg.members.length ? <p className="text-[13px] text-muted-foreground">{pkg.members.join(", ")}</p> : null}
          </header>
          <LiveFeedbackCard
            key={pkg.rowId}
            rowId={pkg.rowId}
            remote={pkg.grade.feedback}
            remoteStartedAt={session.load?.startedAt ?? 0}
            published={pkg.grade.published}
            publishing={saves.publishingGrades}
            publishPrimary={pkg.grade.complete}
            onPublish={(feedback) => void saves.publishCycleGrades(feedback)}
          />
          <FinalCutGradeCard
            key={`grades:${pkg.rowId}`}
            rowId={pkg.rowId}
            grade={pkg.grade}
            onSave={saves.saveGrade}
            onPenaltyChanged={() => void session.reload()}
            message={saves.gradePreview}
            savePrimary={!pkg.grade.complete}
            compact
            stickySave={false}
          />
        </div>
      )}
    </SidePanel>
  );
}
