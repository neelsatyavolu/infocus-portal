"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, CalendarX, History, Plus, RotateCw } from "lucide-react";
import { Alert } from "@/components/kit/alert";
import { EmptyState } from "@/components/kit/empty-state";
import { Panel } from "@/components/kit/panel";
import { SectionHeader } from "@/components/kit/section";
import { Spinner } from "@/components/kit/spinner";
import { CountBadge, StatusTag } from "@/components/kit/status-tag";
import { ExportCsvButton } from "@/components/kit/export-csv-button";
import { PageHeader } from "@/components/page-header";
import { Button, buttonVariants } from "@/components/ui/button";
import { MAX_PACKAGES_PER_SHOW } from "@/src/lib/publishing-queue";
import { AddPackageDialog } from "./add-package-dialog";
import { CoReportersDialog, type CoReportersTarget } from "./co-reporters-dialog";
import { HoldShowDialog, type HoldTarget } from "./hold-show-dialog";
import { MoveToShowDialog, type MoveTarget } from "./move-to-show-dialog";
import { PastShows, pastRowAnchorId } from "./past-shows";
import { PublishConfirmDialog, type PublishTarget } from "./publish-confirm-dialog";
import PublishingManagers from "./publishing-managers";
import { QueuePackageRow } from "./queue-package-row";
import { QueueSkeleton } from "./queue-skeleton";
import { QueueSummary } from "./queue-summary";
import type { OccupiedOn, QueueData, QueueRow } from "./queue-types";
import { buildQueueView, countOnShow } from "./queue-view-model";
import { RECENT_PUBLICATIONS_ID, RecentPublications } from "./recent-publications";
import { ShowRundown, showAnchorId } from "./show-rundown";
import { TitleDialog, type TitleTarget } from "./title-dialog";
import { TossDialog, type TossTarget } from "./toss-dialog";
import { usePublishingQueue } from "./use-publishing-queue";
import { useQueueDrag, type DropPoint } from "./use-queue-drag";
import { useQueueSettle } from "./use-queue-settle";

const UNASSIGNED_ID = "queue-unassigned";

function liveRowAnchorId(rowId: string) {
  return `queue-row-${rowId}`;
}

/** Scrolls to a jump target and moves focus there, so keyboard users continue from it. */
function scrollToElement(id: string) {
  const element = document.getElementById(id);
  if (!element) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  element.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
  if (!element.hasAttribute("tabindex") && element.tabIndex < 0) element.setAttribute("tabindex", "-1");
  element.focus({ preventScroll: true });
}

/** The line under "Upcoming shows" when nothing is queued for a show. */
function emptyQueueSentence(canEdit: boolean, hasPast: boolean) {
  if (hasPast) return "Nothing upcoming. Open Past shows for earlier air dates.";
  return canEdit ? "Nothing queued yet. Add a package to fill the next show." : "Nothing queued yet.";
}

/** Focus ring for a Panel that a summary tile jumps to. */
const PANEL_JUMP_TARGET = "scroll-mt-24 outline-none focus-visible:ring-2 focus-visible:ring-ring";

/**
 * Publishing Queue. Producers: is every upcoming show covered, and is YouTube OK? Then fill or
 * move packages. Website managers (read-only): what is on YouTube, and where is the embed code?
 */
export default function PublishingQueueClient({
  canEdit,
  canHold = false,
  initialData
}: {
  canEdit: boolean;
  /** EP and up: may hold a show day (it names the day on the calendar). */
  canHold?: boolean;
  initialData: QueueData | null;
}) {
  const queue = usePublishingQueue(initialData);
  const { rows, upcoming, today, publishingConfigured, busyId } = queue;
  const [addOpen, setAddOpen] = useState(false);
  const router = useRouter();
  const params = useSearchParams();
  const pastOpen = params.get("view") === "past";
  // Targets stay set while their dialog animates closed; `open` is what closes it.
  const [moveDialog, setMoveDialog] = useState<{ open: boolean; target: MoveTarget | null }>({ open: false, target: null });
  const [publishDialog, setPublishDialog] = useState<{ open: boolean; target: PublishTarget | null }>({
    open: false,
    target: null
  });
  const [coReportersDialog, setCoReportersDialog] = useState<{ open: boolean; target: CoReportersTarget | null }>({
    open: false,
    target: null
  });
  const [titleDialog, setTitleDialog] = useState<{ open: boolean; target: TitleTarget | null }>({ open: false, target: null });
  const [tossDialog, setTossDialog] = useState<{ open: boolean; target: TossTarget | null }>({ open: false, target: null });
  const [holdDialog, setHoldDialog] = useState<{ open: boolean; target: HoldTarget | null }>({ open: false, target: null });
  // A show date or row id, ringed for a moment after a jump from a summary tile.
  const [flash, setFlash] = useState<string | null>(null);

  useEffect(() => {
    if (!flash) return;
    const timer = window.setTimeout(() => setFlash(null), 1600);
    return () => window.clearTimeout(timer);
  }, [flash]);

  const view = useMemo(() => buildQueueView(rows, upcoming, today), [rows, upcoming, today]);
  const occupiedOn = useCallback<OccupiedOn>((date, exclude) => countOnShow(rows, date, exclude), [rows]);
  const listRef = useRef<HTMLOListElement>(null);
  const capture = useQueueSettle(listRef, rows.map((row) => `${row.id}@${row.queuedForShowDate}`).join());
  const move = (rowId: string, showDate: string, droppedAt?: DropPoint) => {
    capture(droppedAt && { id: liveRowAnchorId(rowId), ...droppedAt });
    void queue.updateQueue(rowId, true, showDate);
  };
  const upcomingDates = useMemo(() => new Set(upcoming.map((show) => show.date)), [upcoming]);
  const drag = useQueueDrag({
    rows,
    occupiedOn,
    upcomingDates,
    onMove: move,
    onDropOnPackage: (rowId, targetRowId) => {
      capture();
      void queue.dropOnPackage(rowId, targetRowId);
    }
  });
  const canPublish = canEdit && publishingConfigured === true;
  const { summary } = view;
  const hasPast = view.past.length > 0;
  const lastShow = view.shows[view.shows.length - 1];
  const showHold =
    canEdit && canHold
      ? {
          busyDate: busyId?.startsWith("show:") ? busyId.slice("show:".length) : null,
          onHold: (show: { date: string; dateLabel: string }) =>
            setHoldDialog({ open: true, target: { date: show.date, dateLabel: show.dateLabel } }),
          onRelease: (date: string) => void queue.setShowHold(date, null)
        }
      : undefined;

  function jump(elementId: string, key: string) {
    scrollToElement(elementId);
    setFlash(key);
  }

  function jumpToFailed() {
    const failed = summary.firstFailed;
    if (!failed) return;
    if (failed.past) {
      router.push(`/publishing-queue?view=past&package=${encodeURIComponent(failed.id)}`);
      setFlash(failed.id);
    } else {
      jump(liveRowAnchorId(failed.id), failed.id);
    }
  }

  function openAdd() {
    setAddOpen(true);
    void queue.loadCandidates();
  }

  function changeAddOpen(open: boolean) {
    setAddOpen(open);
    if (!open) queue.stopCandidates();
  }

  function renderRow(row: QueueRow, place: "live" | "past" | "recent") {
    const busy = busyId === row.id;
    const anchorId = place === "past" ? pastRowAnchorId(row.id) : place === "live" ? liveRowAnchorId(row.id) : undefined;
    return (
      <QueuePackageRow
        key={row.id}
        row={row}
        canEdit={canEdit}
        anchorId={anchorId}
        busy={busy}
        dragging={drag.draggingId === row.id}
        highlighted={flash === row.id}
        dragProps={canEdit && place === "live" ? drag.rowDragProps(row, busy) : undefined}
        dropProps={canEdit && place === "live" ? drag.packageDropProps(row) : undefined}
        dropTarget={drag.overRowId === row.id}
        onMove={(target) =>
          setMoveDialog({
            open: true,
            target: { row: target, options: place === "past" ? view.pastOptions : upcoming, returnFocusId: anchorId }
          })
        }
        onPublish={canPublish ? (target) => setPublishDialog({ open: true, target: { row: target, returnFocusId: anchorId } }) : undefined}
        onCoReporters={(target) => setCoReportersDialog({ open: true, target: { row: target, returnFocusId: anchorId } })}
        onRename={(target) => setTitleDialog({ open: true, target: { row: target, returnFocusId: anchorId } })}
        onToss={(target) => setTossDialog({ open: true, target: { kind: "package", row: target, returnFocusId: anchorId } })}
        onRemove={(rowId) => void queue.updateQueue(rowId, false)}
      />
    );
  }

  return (
    <div className="@container route-enter space-y-6">
      <PageHeader
        status={canEdit ? undefined : <StatusTag>Read only</StatusTag>}
        title={pastOpen ? "Past shows" : "Publishing Queue"}
        description={
          pastOpen
            ? `Earlier shows and their packages, newest first.${canEdit ? " You can still move, publish, download or remove them." : ""}`
            : canEdit
              ? `New packages fill the next empty show. Drag up to ${MAX_PACKAGES_PER_SHOW} onto a show, or onto a package to take its place.`
              : "Packages lined up for each show. Open one for its video and embed code."
        }
        actions={
          pastOpen ? (
            <Link href="/publishing-queue" className={buttonVariants({ variant: "outline" })}>
              <ArrowLeft aria-hidden /> Upcoming shows
            </Link>
          ) : (
            <>
              {canEdit ? <PublishingManagers /> : null}
              <Link href="/publishing-queue?view=past" className={buttonVariants({ variant: "outline" })}>
                <History aria-hidden />
                Past shows
                {hasPast ? (
                  <span className="text-muted-foreground">{view.past.length}</span>
                ) : null}
              </Link>
              <ExportCsvButton href="/api/package-cycle/queue/export" title="Every queued package, past shows included" />
              {canEdit ? (
                <Button type="button" onClick={openAdd}>
                  <Plus aria-hidden />
                  Add package
                </Button>
              ) : null}
            </>
          )
        }
      />

      {queue.phase === "loading" ? <QueueSkeleton tiles={canEdit ? 4 : 2} /> : null}

      {queue.phase === "error" ? (
        <Alert
          tone="danger"
          action={
            <Button type="button" size="sm" variant="outline" disabled={queue.retrying} onClick={() => void queue.retry()}>
              {queue.retrying ? <Spinner /> : <RotateCw aria-hidden />}
              Try again
            </Button>
          }
        >
          Couldn&apos;t load the publishing queue.
        </Alert>
      ) : null}

      {queue.phase === "ready" && pastOpen ? (
        <PastShows past={view.past} focusRowId={params.get("package")} renderRow={(row) => renderRow(row, "past")} />
      ) : null}

      {queue.phase === "ready" && !pastOpen ? (
        <>
          <QueueSummary
            summary={summary}
            canEdit={canEdit}
            publishingConfigured={publishingConfigured}
            overflow={queue.overflow}
            onJumpToShow={(date) => jump(showAnchorId(date), date)}
            onJumpToUnassigned={() => scrollToElement(UNASSIGNED_ID)}
            onJumpToFailed={jumpToFailed}
            onShowPublished={canEdit ? undefined : () => scrollToElement(RECENT_PUBLICATIONS_ID)}
          />

          {!canEdit && view.recentPublished.length > 0 ? (
            <RecentPublications
              rows={view.recentPublished}
              className={PANEL_JUMP_TARGET}
              renderRow={(row) => renderRow(row, "recent")}
            />
          ) : null}

          {/* Packages with no show need action first, and they are not upcoming shows: their own section. */}
          {view.unassigned.length > 0 ? (
            <Panel
              id={UNASSIGNED_ID}
              title="No show assigned"
              titleAs="h2"
              status={
                <CountBadge
                  count={view.unassigned.length}
                  tone={canEdit ? "warning" : "neutral"}
                  srLabel={`${view.unassigned.length} without a show`}
                />
              }
              description={canEdit ? "Drag each one onto a show, or use Move in its menu." : undefined}
              className={PANEL_JUMP_TARGET}
            >
              <div className="grid gap-2 sm:grid-cols-2">{view.unassigned.map((row) => renderRow(row, "live"))}</div>
            </Panel>
          ) : null}

          <section className="space-y-3 pt-2">
          <SectionHeader
            title="Upcoming shows"
            description={
              !lastShow ? undefined : summary.liveCount === 0 ? (
                emptyQueueSentence(canEdit, hasPast)
              ) : (
                `${view.shows.length} show ${view.shows.length === 1 ? "day" : "days"} · through ${lastShow.shortLabel}`
              )
            }
          />

          {view.shows.length > 0 ? (
            <ShowRundown
              shows={view.shows}
              canEdit={canEdit}
              hold={showHold}
              onShowToss={
                canEdit
                  ? (show) =>
                      setTossDialog({
                        open: true,
                        target: { kind: "show", date: show.date, dateLabel: show.dateLabel, toss: show.toss }
                      })
                  : undefined
              }
              busyDate={busyId?.startsWith("show:") ? busyId.slice("show:".length) : null}
              draggingId={drag.draggingId}
              overDate={drag.overDate}
              highlightDate={flash}
              canDropOn={drag.canDropOn}
              showDropProps={drag.showDropProps}
              listRef={listRef}
              renderRow={(row) => renderRow(row, "live")}
            />
          ) : (
            <EmptyState
              icon={CalendarX}
              title="No show days coming up"
              description={
                // Packages without a show are listed above; never say the queue is empty then.
                view.unassigned.length > 0
                  ? "Packages without a show are listed above."
                  : emptyQueueSentence(canEdit, hasPast)
              }
              className="rounded-xl bg-card"
            />
          )}
          </section>
        </>
      ) : null}

      {canEdit ? (
        <>
          <AddPackageDialog
            open={addOpen}
            onOpenChange={changeAddOpen}
            candidates={queue.candidates}
            candidatesStatus={queue.candidatesStatus}
            busyId={busyId}
            onAddCandidate={(rowId) => void queue.updateQueue(rowId, true)}
            onRetryCandidates={() => void queue.loadCandidates()}
            onCustomAdded={queue.afterCustomAdded}
          />
          <MoveToShowDialog
            open={moveDialog.open}
            target={moveDialog.target}
            occupiedOn={occupiedOn}
            onMove={move}
            onClose={() => setMoveDialog((current) => ({ ...current, open: false }))}
          />
          {showHold ? (
            <HoldShowDialog
              open={holdDialog.open}
              target={holdDialog.target}
              onHold={(date, label) => void queue.setShowHold(date, label)}
              onClose={() => setHoldDialog((current) => ({ ...current, open: false }))}
            />
          ) : null}
          <CoReportersDialog
            open={coReportersDialog.open}
            target={coReportersDialog.target}
            onSave={queue.setExtraWriters}
            onClose={() => setCoReportersDialog((current) => ({ ...current, open: false }))}
          />
          <TitleDialog
            open={titleDialog.open}
            target={titleDialog.target}
            onSave={queue.setTitle}
            onClose={() => setTitleDialog((current) => ({ ...current, open: false }))}
          />
          <TossDialog
            open={tossDialog.open}
            target={tossDialog.target}
            onSave={(target, toss) =>
              target.kind === "package" ? queue.setToss(target.row.id, toss) : queue.setShowToss(target.date, toss)
            }
            onClose={() => setTossDialog((current) => ({ ...current, open: false }))}
          />
          <PublishConfirmDialog
            open={publishDialog.open}
            target={publishDialog.target}
            onClose={() => setPublishDialog((current) => ({ ...current, open: false }))}
            onConfirm={(row) => void queue.publishNow(row)}
          />
        </>
      ) : null}
    </div>
  );
}
