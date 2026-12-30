"use client";

import { useEffect, useState } from "react";
import { PanelHeader, PanelLink } from "@/components/kit/panel";
import { StatusTag } from "@/components/kit/status-tag";
import { editingHref, editSummaryStatus, type ShowEditSummary } from "@/src/lib/show-editor-views";

/**
 * One line on The Show for this date's automatic edit: where it stands, and a link to the Editing tab,
 * where it's started, reviewed and scheduled. Hidden when the route answers 401 or 403.
 */
export function ShowEditSummaryCard({ showDate, refreshKey }: { showDate: string; refreshKey: number }) {
  const [summary, setSummary] = useState<{ date: string; value: ShowEditSummary } | null>(null);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let current = true;
    fetch(`/api/show-roles/edits?date=${encodeURIComponent(showDate)}&summary=1`, { cache: "no-store" })
      .then(async (response) => {
        if (response.status === 401 || response.status === 403) {
          if (current) setHidden(true);
          return;
        }
        const body = (await response.json().catch(() => ({}))) as { data?: ShowEditSummary };
        if (current && response.ok && body.data) setSummary({ date: showDate, value: body.data });
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [showDate, refreshKey]);

  if (hidden) return null;
  const value = summary?.date === showDate ? summary.value : null;
  const status = value ? editSummaryStatus(value) : null;
  return (
    <section aria-labelledby="show-editing-title" className="rounded-xl bg-card px-4 py-4 md:px-6 md:py-5">
      <PanelHeader
        title="Automatic editing"
        titleAs="h2"
        titleId="show-editing-title"
        // Keeps its line while the status loads.
        description={
          <span className="block min-h-5">{status ? <StatusTag wrap tone={status.tone}>{status.label}</StatusTag> : null}</span>
        }
        actions={<PanelLink href={editingHref({ date: showDate })}>Open Editing</PanelLink>}
      />
    </section>
  );
}
