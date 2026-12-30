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
  past,
  focusRowId,
  renderRow
}: {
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
    <section aria-label="Past shows">
      {past.length === 0 ? (
        <EmptyState icon={History} title="No past shows yet" className="rounded-xl bg-card" />
      ) : (
        <ol aria-label="Past shows" className="space-y-0.5 rounded-xl bg-card p-1.5 md:p-2">
          {past.map((show) => {
            const full = show.rows.length >= MAX_PACKAGES_PER_SHOW;
            return (
              <li key={show.date} className="grid items-center gap-x-4 gap-y-2 px-2.5 py-3 md:px-4 @min-[54rem]:grid-cols-[13rem_minmax(0,1fr)]">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 @min-[54rem]:flex-col @min-[54rem]:items-start">
                  <h2 className="min-w-0 break-words text-[15px] font-semibold text-foreground">{show.label}</h2>
                  {full ? (
                    <StatusTag size="sm">Full</StatusTag>
                  ) : (
                    <span className="text-[13px] text-muted-foreground">
                      <span aria-hidden>
                        {show.rows.length}/{MAX_PACKAGES_PER_SHOW}
                      </span>
                      <span className="sr-only">
                        {show.rows.length} of {MAX_PACKAGES_PER_SHOW} packages
                      </span>
                    </span>
                  )}
                </div>
                <div className="grid min-w-0 gap-2">{show.rows.map((row) => renderRow(row))}</div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
