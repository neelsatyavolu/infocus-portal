"use client";

import { useEffect, type ReactNode } from "react";
import { History } from "lucide-react";
import { EmptyState } from "@/components/kit/empty-state";
import { StatusTag } from "@/components/kit/status-tag";
import { MAX_PACKAGES_PER_SHOW } from "@/src/lib/publishing-queue";
import type { QueueRow } from "./queue-types";
import type { PastShowView } from "./queue-view-model";

export function pastRowAnchorId(rowId: string) {
  return `past-row-${rowId}`;
}

/** Full archive. Row actions retain their own targeted confirmation dialogs. */
export function PastShows({
  canEdit,
  past,
  focusRowId,
  renderRow
}: {
  canEdit: boolean;
  past: PastShowView[];
  /** Scrolled into view on open (a failed upload or a published package from a summary tile). */
  focusRowId: string | null;
  renderRow: (row: QueueRow) => ReactNode;
}) {
  useEffect(() => {
    if (!focusRowId) return;
    const frame = window.requestAnimationFrame(() => {
      const row = document.getElementById(pastRowAnchorId(focusRowId));
      row?.scrollIntoView({ block: "center" });
      row?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [focusRowId]);

  return (
    <section aria-label="Past shows" className="space-y-4">
      {canEdit ? <p className="text-sm text-muted-foreground">You can still move, publish, download or remove these packages.</p> : null}
      {past.length === 0 ? (
        <EmptyState icon={History} title="No past shows yet." />
      ) : (
        <ol aria-label="Past shows" className="divide-y divide-border border border-border bg-card">
          {past.map((show) => {
            const full = show.rows.length >= MAX_PACKAGES_PER_SHOW;
            return (
              <li key={show.date} className="grid items-start gap-3 p-4 @min-[56rem]:grid-cols-[12rem_minmax(0,1fr)]">
                <div className="flex flex-wrap items-center justify-between gap-2 @min-[56rem]:flex-col @min-[56rem]:items-start">
                  <h2 className="min-w-0 break-words text-base font-semibold text-foreground">{show.label}</h2>
                  {full ? (
                    <StatusTag size="sm">Full</StatusTag>
                  ) : (
                    <span className="font-mono-broadcast text-xs tabular-nums text-muted-foreground">
                      <span aria-hidden>
                        {show.rows.length}/{MAX_PACKAGES_PER_SHOW}
                      </span>
                      <span className="sr-only">
                        {show.rows.length} of {MAX_PACKAGES_PER_SHOW} packages
                      </span>
                    </span>
                  )}
                </div>
                <div className="grid min-w-0 gap-3 @min-[46rem]:grid-cols-2">{show.rows.map((row) => renderRow(row))}</div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
