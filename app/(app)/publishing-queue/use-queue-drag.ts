"use client";

import { useEffect, useRef, useState, type DragEvent, type RefObject } from "react";
import { toast } from "sonner";
import { QUEUE_SHOW_FULL_MESSAGE, UNASSIGNED_SHOW_KEY, canManuallyPlaceOnShow } from "@/src/lib/publishing-queue";
import type { OccupiedOn, QueueRow } from "./queue-types";

/** Where the dragged package's top left corner was when it was let go (viewport px). */
export type DropPoint = { left: number; top: number };

export type RowDragProps = {
  draggable: boolean;
  onDragStart: (event: DragEvent<HTMLElement>) => void;
  onDragEnd: () => void;
};

/** A queued package as a drop target: the dragged one takes its place and the rest shift. */
export type PackageDropProps = {
  onDragOver: (event: DragEvent<HTMLElement>) => void;
  onDragLeave: (event: DragEvent<HTMLElement>) => void;
  onDrop: (event: DragEvent<HTMLElement>) => void;
};

export type ShowDropProps = {
  onDragOver: (event: DragEvent<HTMLElement>) => void;
  onDragLeave: (event: DragEvent<HTMLElement>) => void;
  onDrop: (event: DragEvent<HTMLElement>) => void;
};

/** How close to the top or bottom edge (px) the pointer must be to scroll, and the fastest step. */
const EDGE_ZONE = 96;
const MAX_STEP = 28;

/** The nearest ancestor that scrolls vertically, or the page itself. */
function scrollParentOf(element: HTMLElement | null): HTMLElement | null {
  for (let node = element?.parentElement ?? null; node; node = node.parentElement) {
    const overflowY = getComputedStyle(node).overflowY;
    if ((overflowY === "auto" || overflowY === "scroll") && node.scrollHeight > node.clientHeight) return node;
  }
  return null;
}

/**
 * While a package is dragged, holding it near the top or bottom edge scrolls the list (faster
 * the closer it gets), so a package far down can go to the top in one drag.
 */
function useEdgeAutoScroll(active: boolean, container: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!active) return;
    function onDragOver(event: globalThis.DragEvent) {
      const scroller = container.current;
      const rect = scroller ? scroller.getBoundingClientRect() : null;
      const top = Math.max(rect?.top ?? 0, 0);
      const bottom = Math.min(rect?.bottom ?? window.innerHeight, window.innerHeight);
      let step = 0;
      if (event.clientY < top + EDGE_ZONE) step = -Math.ceil(((top + EDGE_ZONE - event.clientY) / EDGE_ZONE) * MAX_STEP);
      else if (event.clientY > bottom - EDGE_ZONE) {
        step = Math.ceil(((event.clientY - (bottom - EDGE_ZONE)) / EDGE_ZONE) * MAX_STEP);
      }
      if (step === 0) return;
      if (scroller) scroller.scrollBy(0, step);
      else window.scrollBy(0, step);
    }
    document.addEventListener("dragover", onDragOver);
    return () => document.removeEventListener("dragover", onDragOver);
  }, [active, container]);
}

/**
 * Producers drag a package onto a show (mouse only; phones use Move to another show). A show
 * accepts while it has room (max 2), and always accepts the package already on it. Dropping on a
 * package on an upcoming show puts the dragged one in its place and shifts the rest.
 */
export function useQueueDrag({
  rows,
  occupiedOn,
  upcomingDates,
  onMove,
  onDropOnPackage
}: {
  rows: QueueRow[];
  occupiedOn: OccupiedOn;
  /** Dates of the upcoming shows the page lists; only packages on these are drop targets. */
  upcomingDates: ReadonlySet<string>;
  onMove: (rowId: string, showDate: string, droppedAt: DropPoint) => void;
  onDropOnPackage: (rowId: string, targetRowId: string) => void;
}) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [overDate, setOverDate] = useState<string | null>(null);
  const [overRowId, setOverRowId] = useState<string | null>(null);
  /** The pointer's place inside the package it picked up. */
  const grip = useRef<DropPoint>({ left: 0, top: 0 });
  const scroller = useRef<HTMLElement | null>(null);
  useEdgeAutoScroll(draggingId !== null, scroller);

  function acceptsPackageDrop(target: QueueRow) {
    return (
      draggingId !== null &&
      draggingId !== target.id &&
      target.queuedForShowDate !== null &&
      upcomingDates.has(target.queuedForShowDate)
    );
  }

  function canDropOn(date: string) {
    if (date === UNASSIGNED_SHOW_KEY) return false;
    const dragged = draggingId ? rows.find((row) => row.id === draggingId) : null;
    if (dragged?.queuedForShowDate === date) return true;
    return canManuallyPlaceOnShow(occupiedOn(date, draggingId));
  }

  function rowDragProps(row: QueueRow, busy: boolean): RowDragProps {
    return {
      draggable: !busy,
      onDragStart: (event) => {
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", row.id);
        const box = (event.currentTarget.closest("[data-settle]") ?? event.currentTarget).getBoundingClientRect();
        grip.current = { left: event.clientX - box.left, top: event.clientY - box.top };
        scroller.current = scrollParentOf(event.currentTarget);
        setDraggingId(row.id);
      },
      onDragEnd: () => {
        setDraggingId(null);
        setOverDate(null);
        setOverRowId(null);
      }
    };
  }

  function showDropProps(date: string): ShowDropProps {
    return {
      onDragOver: (event) => {
        if (!canDropOn(date)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
        setOverDate(date);
      },
      onDragLeave: (event) => {
        if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
        setOverDate((current) => (current === date ? null : current));
      },
      onDrop: (event) => {
        event.preventDefault();
        setOverDate(null);
        const rowId = event.dataTransfer.getData("text/plain");
        setDraggingId(null);
        if (!rowId || date === UNASSIGNED_SHOW_KEY) return;
        const row = rows.find((item) => item.id === rowId);
        if (!row || row.queuedForShowDate === date) return;
        if (!canManuallyPlaceOnShow(occupiedOn(date, rowId))) {
          toast.error(QUEUE_SHOW_FULL_MESSAGE);
          return;
        }
        onMove(rowId, date, { left: event.clientX - grip.current.left, top: event.clientY - grip.current.top });
      }
    };
  }

  function packageDropProps(target: QueueRow): PackageDropProps {
    return {
      onDragOver: (event) => {
        if (!acceptsPackageDrop(target)) return;
        // The package wins over the show around it.
        event.preventDefault();
        event.stopPropagation();
        event.dataTransfer.dropEffect = "move";
        setOverRowId(target.id);
        setOverDate(null);
      },
      onDragLeave: (event) => {
        if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
        setOverRowId((current) => (current === target.id ? null : current));
      },
      onDrop: (event) => {
        if (!acceptsPackageDrop(target)) return;
        event.preventDefault();
        event.stopPropagation();
        const rowId = event.dataTransfer.getData("text/plain") || draggingId;
        setOverRowId(null);
        setOverDate(null);
        setDraggingId(null);
        if (rowId && rowId !== target.id) onDropOnPackage(rowId, target.id);
      }
    };
  }

  return { draggingId, overDate, overRowId, canDropOn, rowDragProps, showDropProps, packageDropProps };
}
