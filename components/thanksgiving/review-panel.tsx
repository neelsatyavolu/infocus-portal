"use client";

import { useState } from "react";
import { toast } from "sonner";
import { DataTable } from "@/components/kit/data-table";
import { StatusTag } from "@/components/kit/status-tag";
import { Button } from "@/components/ui/button";
import type { ReviewRow } from "@/src/server/thanksgiving-review";

const REASON_LABELS: Record<string, string> = {
  automation: "automated browser",
  "inhuman-reaction": "too quick to react",
  "no-reaction-time": "no visitor",
  "too-fast": "clicks too close",
  "rate-limit": "over the rate limits",
  clock: "clock off",
  "outdated-page": "old page",
  duplicate: "sent twice"
};

function rejectedSummary(rejected: Record<string, number>) {
  const parts = Object.entries(rejected)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([reason, count]) => `${count} ${REASON_LABELS[reason] ?? reason}`);
  return parts.length > 0 ? parts.join(", ") : "None";
}

/**
 * Execs only, on /thanksgiving: who the cheat checks rejected catches from, who's flagged and why,
 * and a button to flag someone (off the board, can't win the contest) or clear them.
 */
export function ReviewPanel({ initialRows, endpoint = "/api/thanksgiving/review" }: { initialRows: ReviewRow[]; endpoint?: string }) {
  const [rows, setRows] = useState(initialRows);
  const [busy, setBusy] = useState<string | null>(null);

  async function setFlag(row: ReviewRow, flagged: boolean) {
    setBusy(row.userId);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: row.userId, flagged })
      });
      if (!response.ok) throw new Error(String(response.status));
      const body = (await response.json()) as { data: { review: ReviewRow[] } };
      setRows(body.data.review);
      toast(flagged ? `${row.name} is off the board` : `${row.name} is back on the board`);
    } catch {
      toast.error(`Could not update ${row.name}. Please try again.`);
    } finally {
      setBusy(null);
    }
  }

  const status = (row: ReviewRow) =>
    row.flaggedAt ? (
      <StatusTag tone="danger" wrap title={row.flagReason ?? undefined}>
        Flagged{row.flagReason ? `: ${row.flagReason}` : ""}
      </StatusTag>
    ) : row.botLike > 0 ? (
      <StatusTag tone="warning">Watch</StatusTag>
    ) : (
      <StatusTag tone="success">Clear</StatusTag>
    );
  const action = (row: ReviewRow) => (
    <Button
      size="sm"
      variant={row.flaggedAt ? "outline" : "destructive-quiet"}
      disabled={busy !== null}
      onClick={() => void setFlag(row, !row.flaggedAt)}
    >
      {row.flaggedAt ? "Clear" : "Flag"}
    </Button>
  );

  return (
    <section aria-labelledby="harvest-review" className="space-y-4 pt-6">
      <div>
        <h2 id="harvest-review" className="text-lg font-semibold leading-snug text-foreground">
          Cheat review
        </h2>
        <p className="mt-1 max-w-[70ch] text-sm leading-relaxed text-subtle">
          Execs only. Catches no person could make never count. Accounts with too many of them, or with
          clicks spaced like a script, are flagged automatically: off the board and out of the contest
          until you clear them.
        </p>
      </div>
      <div className="overflow-hidden rounded-xl bg-card md:[&_td:first-child]:pl-6 md:[&_td:last-child]:pr-6 md:[&_th:first-child]:pl-6 md:[&_th:last-child]:pr-6">
        <DataTable
          caption="Cheat review"
          rows={rows}
          rowKey={(row) => row.userId}
          columns={[
            { key: "name", header: "Name", render: (row) => <span className="font-medium">{row.name}</span> },
            { key: "total", header: "Total", align: "end", mono: true, width: "6rem", render: (row) => row.total },
            { key: "rejected", header: "Rejected catches", render: (row) => <span className="text-subtle">{rejectedSummary(row.rejected)}</span> },
            { key: "status", header: "Status", render: status }
          ]}
          rowActions={action}
          renderMobileRow={(row) => (
            <div className="flex items-start gap-3 px-4 py-3">
              <div className="min-w-0 flex-1 space-y-1">
                <p className="break-words text-sm font-medium text-foreground">{row.name}</p>
                <p className="text-[13px] text-subtle">{`${row.total} points · Rejected: ${rejectedSummary(row.rejected)}`}</p>
                {status(row)}
              </div>
              {action(row)}
            </div>
          )}
        />
      </div>
    </section>
  );
}
