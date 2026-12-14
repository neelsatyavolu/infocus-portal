"use client";

import { pointerSafeAutoFocus } from "@/components/meetings/focus-modality";
import { useEffect, useState } from "react";
import { ClipboardCheck, Play, X } from "lucide-react";
import { ActionBar } from "@/components/kit/action-bar";
import { EmptyState, ErrorState } from "@/components/kit/empty-state";
import { LoadingRegion, Skeleton } from "@/components/kit/skeleton";
import { StatusTag } from "@/components/kit/status-tag";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { errorMessage, meetingsApi } from "@/src/lib/meetings/client/api";
import { formatWatchTime } from "@/src/lib/meetings/client/watch-sync";
import type { MeetingGradingItem } from "@/src/lib/meetings/types";
import { cn } from "@/src/lib/utils";
import { IconButton } from "../call/call-button";

const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-green)]";
/** Side padding shared by every band of the dialog, so their edges line up. */
const BAND = "px-4 sm:px-6";

function QueueRow({
  item,
  index,
  selected,
  playing,
  onSelect,
  onStart
}: {
  item: MeetingGradingItem;
  index: number;
  selected: boolean;
  playing: boolean;
  onSelect: () => void;
  onStart: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        aria-pressed={selected}
        onClick={onSelect}
        onDoubleClick={onStart}
        className={cn(
          "grid w-full grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-3 rounded-md border px-3 py-3 text-left transition-colors",
          selected ? "border-[var(--brand-green)] bg-[var(--ink-3)]" : "border-border hover:bg-[var(--ink-3)]",
          FOCUS
        )}
      >
        <span className="font-mono text-xs tabular-nums text-muted-foreground">{index + 1}</span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold text-foreground">{item.topic}</span>
          <span className="block truncate text-xs text-muted-foreground">
            Cycle {item.cycleNumber} · Final Cut v{item.versionNumber}
            {item.durationSeconds ? ` · ${formatWatchTime(item.durationSeconds)}` : ""}
            {item.members.length ? ` · ${item.members.join(", ")}` : ""}
          </span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1">
          {playing ? (
            <StatusTag tone="success" size="sm">
              Playing
            </StatusTag>
          ) : (
            <StatusTag tone={item.mineDone ? "success" : "warn"} size="sm">
              {item.mineDone ? "You scored" : "To score"}
            </StatusTag>
          )}
          {item.gradersTotal > 0 ? (
            <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
              {item.gradersDone}/{item.gradersTotal} execs done
            </span>
          ) : null}
        </span>
      </button>
    </li>
  );
}

function RowsSkeleton() {
  return (
    <LoadingRegion label="Loading the grading queue">
      <div aria-hidden className="space-y-2">
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton key={index} className="h-[62px] w-full rounded-md" />
        ))}
      </div>
    </LoadingRegion>
  );
}

/**
 * Start a grading session (execs-only meetings): every Final Cut, from any cycle, that an
 * executive producer hasn't finished scoring, in order (oldest cycle first, then the roster).
 * Start plays the picked package for everyone and opens the grading panel; Next in the panel
 * goes down this list. Full screen on phones.
 */
export function GradingQueueDialog({
  open,
  onOpenChange,
  replacing,
  playingRowId,
  onStart
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Something is already playing: starting replaces it for everyone. */
  replacing: boolean;
  /** The package on screen now, if a session is running. */
  playingRowId: string | null;
  onStart: (item: MeetingGradingItem) => void;
}) {
  const [items, setItems] = useState<MeetingGradingItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [prevLoad, setPrevLoad] = useState({ open: false, attempt });
  if (prevLoad.open !== open || prevLoad.attempt !== attempt) {
    setPrevLoad({ open, attempt });
    if (open) {
      setError(null);
      setItems(null);
      setSelectedId(null);
    }
  }

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    meetingsApi
      .gradingQueue()
      .then((queue) => {
        if (!cancelled) setItems(queue.items);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(errorMessage(err, "Couldn't load the grading queue."));
      });
    return () => {
      cancelled = true;
    };
  }, [open, attempt]);

  // Nothing picked: the first package still to grade (the queue's order).
  const selected = items?.find((item) => item.rowId === selectedId) ?? items?.[0] ?? null;

  const start = (item: MeetingGradingItem) => {
    onStart(item);
    onOpenChange(false);
  };

  const body = error ? (
    <ErrorState title={error} onRetry={() => setAttempt((n) => n + 1)} />
  ) : !items ? (
    <RowsSkeleton />
  ) : items.length === 0 ? (
    <EmptyState icon={ClipboardCheck} title="Every Final Cut is graded." />
  ) : (
    <ol className="space-y-2" aria-label="Packages to grade">
      {items.map((item, index) => (
        <QueueRow
          key={item.rowId}
          item={item}
          index={index}
          selected={selected?.rowId === item.rowId}
          playing={item.rowId === playingRowId}
          onSelect={() => setSelectedId(item.rowId)}
          onStart={() => start(item)}
        />
      ))}
    </ol>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        hideClose
        onOpenAutoFocus={pointerSafeAutoFocus}
        className="flex max-h-[min(720px,85dvh)] max-w-2xl flex-col gap-0 p-0 outline-none sm:p-0 [&>*]:min-w-0 max-sm:h-dvh max-sm:max-h-dvh max-sm:w-screen max-sm:max-w-none max-sm:border-0 max-sm:pt-[env(safe-area-inset-top)]"
      >
        <div className={cn("flex shrink-0 items-start gap-3 pt-4 sm:pt-6", BAND)}>
          <DialogHeader className="min-w-0 flex-1 text-left">
            <DialogTitle>Grading session</DialogTitle>
            <DialogDescription>
              Final Cuts still waiting on an executive producer&apos;s scores. Watch them together in order; everyone
              scores on their own, and anyone can type the group feedback.
            </DialogDescription>
          </DialogHeader>
          <IconButton label="Close" className="-mr-2 -mt-1.5 max-sm:h-10 max-sm:w-10" onClick={() => onOpenChange(false)}>
            <X />
          </IconButton>
        </div>

        <div className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain py-4", BAND)}>{body}</div>

        <div
          className={cn(
            "flex shrink-0 flex-col gap-3 border-t border-border py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:flex-row sm:items-center sm:justify-between",
            BAND
          )}
        >
          <div className="min-w-0 text-sm" aria-live="polite">
            <p className="truncate text-muted-foreground">
              {selected ? `Start with ${selected.topic}` : items?.length === 0 ? "Nothing left to grade." : "Loading…"}
            </p>
            {replacing && selected ? (
              <p className="truncate text-xs text-[var(--brand-amber)]">This replaces the video everyone is watching.</p>
            ) : null}
          </div>
          <ActionBar size="touch" fullWidthOnPhone className="shrink-0">
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button disabled={!selected} onClick={() => selected && start(selected)}>
              <Play aria-hidden /> Start grading
            </Button>
          </ActionBar>
        </div>
      </DialogContent>
    </Dialog>
  );
}
