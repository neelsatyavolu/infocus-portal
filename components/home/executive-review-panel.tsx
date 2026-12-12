"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronRight, Clapperboard, FileText, ListFilter } from "lucide-react";
import { StatusTag } from "@/components/kit/status-tag";
import { EmptyLine, MoreLink, PanelError } from "@/components/home/executive-list";
import type { ReviewQueueRow } from "@/components/home/executive-groups";
import { deadlineSoonTag, waitingAge } from "@/components/home/executive-needs";
import { formatDuration } from "@/components/project-assets/format";

// Only the four visible cuts request posters, through the same access check as the player.
function Preview({ preview }: Pick<ReviewQueueRow, "preview">) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    if (!preview) return;
    const controller = new AbortController();
    fetch(`/api/media/${preview.mediaId}/versions/${preview.versionId}/poster`, { signal: controller.signal })
      .then((response) => response.ok ? response.json() : null)
      .then((result) => {
        if (!controller.signal.aborted) setSrc(result?.data?.thumbnailUrl ?? null);
      })
      .catch(() => {}); // A missing poster should leave the stage icon in place.
    return () => controller.abort();
  }, [preview]);
  const Icon = preview ? Clapperboard : FileText;
  return (
    <span className="relative grid aspect-video w-20 shrink-0 place-items-center overflow-hidden rounded-sm bg-[var(--ink-3)] sm:w-36">
      {src ? <Image src={src} alt="" unoptimized fill className="object-cover" onError={() => setSrc(null)} /> :
        <Icon className="size-6 text-muted-foreground" aria-hidden />}
      {preview?.duration ? (
        <span className="font-mono-broadcast absolute bottom-1 right-1 rounded-sm bg-[#0f110f] px-1 text-[11px] text-soft-white">
          {formatDuration(preview.duration)}
        </span>
      ) : null}
    </span>
  );
}

export function ExecutiveReviewPanel({ rows, now }: { rows: ReviewQueueRow[] | null; now: Date }) {
  const [filter, setFilter] = useState("all");
  const matches = rows?.filter((row) => filter === "all" || (filter === "mine" ? row.forViewer : row.stage === filter)) ?? [];
  const shown = matches.slice(0, 4);
  return (
    <section aria-labelledby="home-review" className="min-w-0">
      <div className="mb-4 flex min-h-10 flex-wrap items-center gap-3">
        <h2 id="home-review" className="text-2xl font-semibold tracking-tight">Review queue</h2>
        <span aria-live="polite" className="font-mono-broadcast rounded-sm bg-brand-green/10 px-2 py-0.5 text-sm text-brand-green">
          {rows ? matches.length : "—"}
        </span>
        {rows?.length ? (
          <label className="ml-auto flex h-10 max-w-full items-center gap-2 rounded-md border border-border bg-card px-3 text-sm focus-within:ring-2 focus-within:ring-ring">
            <ListFilter aria-hidden className="size-4" />
            <select aria-label="Filter review queue" className="max-w-44 bg-card outline-none [field-sizing:content]" value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="all">All stages</option>
              <option value="mine">Needs you</option>
              {[...new Set(rows.map((row) => row.stage))].map((stage) => <option key={stage}>{stage}</option>)}
            </select>
          </label>
        ) : null}
      </div>
      <div className="divide-y divide-border border border-border bg-card">
        {!rows ? <PanelError>Couldn’t load the groups. Reload to try again.</PanelError> :
          !shown.length && <EmptyLine>Nothing waiting for review in this view.</EmptyLine>}
        {shown.map((row) => {
          const deadline = deadlineSoonTag(row.dueAt, now);
          const age = row.waitingSince && waitingAge(new Date(row.waitingSince), now);
          return (
            <Link key={row.key} href={row.href as never} className="flex items-center gap-3 p-3 hover:bg-[var(--ink-3)] sm:gap-5 sm:px-5 sm:py-4">
              <Preview key={row.preview?.versionId} preview={row.preview} />
              <div className="grid min-w-0 flex-1 items-center gap-2 sm:grid-cols-[1fr_auto]">
                <div className="min-w-0 break-words">
                  <h3 className="font-semibold leading-tight sm:text-lg">{row.topic}</h3>
                  <p className="mt-1 text-[13px] text-muted-foreground">{[row.cycleLabel, row.members].filter(Boolean).join(" · ")}</p>
                  <p className="mt-1 text-[13px] text-muted-foreground">Waiting on {row.waitingOn}{age && ` for ${age}`}</p>
                </div>
                <div className="flex min-w-0 flex-wrap gap-1.5 sm:max-w-52 sm:flex-col sm:items-end">
                  <StatusTag tone={row.forViewer ? "success" : "neutral"} wrap>{row.stage}</StatusTag>
                  {row.forViewer && <span className="text-xs font-medium text-brand-green">Needs you</span>}
                  {deadline && <StatusTag tone={deadline.tone}>{deadline.label}</StatusTag>}
                </div>
              </div>
              <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground max-sm:hidden" />
            </Link>
          );
        })}
        {matches.length > shown.length && <div className="p-3"><MoreLink hidden={matches.length - shown.length} href="/groups" /></div>}
      </div>
    </section>
  );
}
