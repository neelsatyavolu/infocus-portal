"use client";

import type { ReactNode, RefObject } from "react";
import { CalendarClock, CalendarMinus, MessageSquareQuote, Star } from "lucide-react";
import { Spinner } from "@/components/kit/spinner";
import { StatusTag } from "@/components/kit/status-tag";
import { Button } from "@/components/ui/button";
import { MAX_PACKAGES_PER_SHOW } from "@/src/lib/publishing-queue";
import { cn } from "@/src/lib/utils";
import type { QueueRow } from "./queue-types";
import type { ShowView } from "./queue-view-model";
import type { ShowDropProps } from "./use-queue-drag";

/** Element id of a show's row, for the summary tiles' jump links. */
export function showAnchorId(date: string) {
  return `show-${date}`;
}

/** An open slot: words only, a plane while a package is being dragged. */
function EmptySlot({ active, className, children }: { active: boolean; className?: string; children: ReactNode }) {
  return (
    <div
      className={cn(
        "min-h-11 items-center rounded-lg px-3 text-[13px] text-muted-foreground transition-colors",
        active && "bg-well text-foreground",
        className
      )}
    >
      {children}
    </div>
  );
}

/** The fill level in one form on every row and at every width: "0/2", "1/2", "2/2". */
function ShowCount({ count }: { count: number }) {
  const full = count >= MAX_PACKAGES_PER_SHOW;
  return (
    <StatusTag size="sm" tone={count === 0 ? "muted" : "neutral"} title={full ? "Full" : undefined}>
      <span aria-hidden className="tabular-nums">
        {count}/{MAX_PACKAGES_PER_SHOW}
      </span>
      <span className="sr-only">
        {count} of {MAX_PACKAGES_PER_SHOW} packages{full ? ", full" : ""}
      </span>
    </StatusTag>
  );
}

/** Phones only, in place of "0/2": producers see a regular show that needs a package as a warning (as on the Next show tile). */
function OpenShowTag({ needsPackage }: { needsPackage: boolean }) {
  return needsPackage ? (
    <StatusTag size="sm" tone="warning" title="Needs a package">
      Empty
    </StatusTag>
  ) : (
    <StatusTag size="sm" tone="muted" title="No package yet">
      Open
    </StatusTag>
  );
}

/** EP and up: hold a show day for a show without its file yet, or release it to auto-assign. */
export type ShowHoldControls = {
  busyDate: string | null;
  onHold: (show: ShowView) => void;
  onRelease: (date: string) => void;
};

function HoldButton({ show, hold }: { show: ShowView; hold: ShowHoldControls }) {
  const busy = hold.busyDate === show.date;
  const held = Boolean(show.specialName);
  return (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      className="px-2 text-muted-foreground max-md:h-11"
      disabled={busy}
      title={held ? "Release: auto-assign can fill this show again" : "Hold this show for one without a file yet"}
      onClick={() => (held ? hold.onRelease(show.date) : hold.onHold(show))}
    >
      {busy ? <Spinner /> : held ? <CalendarMinus aria-hidden /> : <CalendarClock aria-hidden />}
      {held ? "Release" : "Hold"}
      <span className="sr-only">{` ${show.dateLabel}`}</span>
    </Button>
  );
}

/** Producers: the show's own toss, which they can write even with nothing queued. */
function ShowTossButton({ show, busy, onToss }: { show: ShowView; busy: boolean; onToss: (show: ShowView) => void }) {
  const hasToss = Boolean(show.toss.trim());
  return (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      className={cn("w-9 px-0 max-md:h-11 max-md:w-11", hasToss ? "text-foreground" : "text-muted-foreground")}
      disabled={busy}
      title={hasToss ? `Toss: ${show.toss}` : "Add a toss for this show's teleprompter"}
      onClick={() => onToss(show)}
    >
      <MessageSquareQuote aria-hidden />
      <span className="sr-only">{`${hasToss ? "Edit toss" : "Add toss"}, ${show.dateLabel}`}</span>
    </Button>
  );
}

function ShowRow({
  show,
  canEdit,
  hold,
  onShowToss,
  busyDate,
  dragActive,
  accepting,
  over,
  highlighted,
  dropProps,
  renderRow
}: {
  show: ShowView;
  canEdit: boolean;
  hold?: ShowHoldControls;
  onShowToss?: (show: ShowView) => void;
  busyDate: string | null;
  dragActive: boolean;
  accepting: boolean;
  over: boolean;
  highlighted: boolean;
  dropProps?: ShowDropProps;
  renderRow: (row: QueueRow) => ReactNode;
}) {
  const count = show.rows.length;
  const nextTag = show.isNext ? (show.relative === "Today" ? "Today" : "Next") : null;
  const subline = show.specialName ?? (nextTag === "Today" ? null : show.relative);
  const dropHere = over && accepting;
  const slotActive = dragActive && accepting;

  return (
    <li
      id={showAnchorId(show.date)}
      data-settle
      tabIndex={-1}
      {...dropProps}
      className={cn(
        "relative grid scroll-mt-24 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 rounded-lg px-2.5 py-3 outline-none transition-[background-color,box-shadow,opacity] focus-visible:ring-2 focus-visible:ring-ring md:px-4 @min-[54rem]:grid-cols-[13rem_minmax(0,1fr)_auto]",
        dropHere && "bg-selected",
        dragActive && !accepting && "opacity-60",
        highlighted && !dropHere && "ring-2 ring-accent"
      )}
    >
      <div className="min-w-0">
        <h3 className="break-words text-[15px] font-semibold leading-snug text-foreground" title={show.dateLabel}>
          {show.dateLabel}
        </h3>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[13px] text-muted-foreground">
          {nextTag ? (
            <StatusTag size="sm" tone="success">
              {nextTag}
            </StatusTag>
          ) : null}
          {subline ? (
            <span
              className="flex min-w-0 items-center gap-1"
              title={
                show.specialName
                  ? `${show.specialName}. ${canEdit ? "Auto-assign skips special shows. Drag a package here." : "Special show."}`
                  : undefined
              }
            >
              {show.specialName ? <Star className="h-3 w-3 shrink-0" aria-hidden /> : null}
              {show.specialName ? <span className="sr-only">Special show: </span> : null}
              <span className="break-words">{subline}</span>
            </span>
          ) : null}
          {/* Phones: an empty show is just this line (no drop slot, since touch can't drag; Move is the phone path). */}
          {count === 0 ? (
            <span className="flex md:hidden">
              <OpenShowTag needsPackage={canEdit && !show.specialName} />
            </span>
          ) : null}
          <span className={cn("flex", count === 0 && "max-md:hidden")}>
            <ShowCount count={count} />
          </span>
        </div>
      </div>

      {/* The two slots sit under the date until the queue has room for one line. */}
      <div
        className={cn(
          "grid min-w-0 grid-cols-1 gap-2 @max-[54rem]:order-last @max-[54rem]:col-span-2",
          count === 0 && "max-md:hidden",
          count === 1 && canEdit && "md:grid-cols-[minmax(0,1fr)_9.5rem]"
        )}
      >
        {show.rows.map((row) => (
          <div key={row.id} className="min-w-0">
            {renderRow(row)}
          </div>
        ))}
        {count === 0 ? (
          <EmptySlot active={slotActive} className="flex">
            {canEdit ? (dropHere ? "Drop here" : "Drop a package here") : "No package yet"}
          </EmptySlot>
        ) : null}
        {count === 1 && canEdit ? (
          <EmptySlot active={slotActive} className="hidden md:flex">
            {dropHere ? "Drop here" : "Room for one more"}
          </EmptySlot>
        ) : null}
      </div>

      {onShowToss || hold ? (
        <div className="flex items-center justify-end">
          {onShowToss ? <ShowTossButton show={show} busy={busyDate === show.date} onToss={onShowToss} /> : null}
          {hold ? <HoldButton show={show} hold={hold} /> : null}
        </div>
      ) : null}
    </li>
  );
}

/**
 * The live list as a rundown: one row per show (date, then its two package slots), so "is every
 * show covered?" is a scan down one column. The whole row is the drop target.
 */
export function ShowRundown({
  shows,
  canEdit,
  hold,
  onShowToss,
  busyDate,
  draggingId,
  overDate,
  highlightDate,
  canDropOn,
  showDropProps,
  listRef,
  renderRow
}: {
  shows: ShowView[];
  canEdit: boolean;
  /** Only for people who can edit the calendar. */
  hold?: ShowHoldControls;
  /** Producers: write a show's own toss. */
  onShowToss?: (show: ShowView) => void;
  /** The show a hold or toss save is running on. */
  busyDate: string | null;
  draggingId: string | null;
  overDate: string | null;
  highlightDate: string | null;
  canDropOn: (date: string) => boolean;
  showDropProps: (date: string) => ShowDropProps;
  listRef: RefObject<HTMLOListElement | null>;
  renderRow: (row: QueueRow) => ReactNode;
}) {
  return (
    <ol ref={listRef} aria-label="Upcoming shows" className="space-y-0.5 rounded-xl bg-card p-1.5 md:p-2">
      {shows.map((show) => (
        <ShowRow
          key={show.date}
          show={show}
          canEdit={canEdit}
          hold={hold}
          onShowToss={onShowToss}
          busyDate={busyDate}
          dragActive={canEdit && draggingId !== null}
          accepting={canEdit && canDropOn(show.date)}
          over={overDate === show.date}
          highlighted={highlightDate === show.date}
          dropProps={canEdit ? showDropProps(show.date) : undefined}
          renderRow={renderRow}
        />
      ))}
    </ol>
  );
}
