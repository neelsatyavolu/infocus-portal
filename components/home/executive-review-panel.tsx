"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Clapperboard, FileText } from "lucide-react";
import { Panel } from "@/components/kit/panel";
import { StatusTag } from "@/components/kit/status-tag";
import { NativeSelect } from "@/components/ui/native-select";
import { EmptyLine, HOME_LIST_CLASS, MoreLink, PanelError } from "@/components/home/executive-list";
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
    <span className="relative grid aspect-video w-20 shrink-0 place-items-center overflow-hidden rounded-md bg-well sm:w-32">
      {src ? <Image src={src} alt="" unoptimized fill className="object-cover" onError={() => setSrc(null)} /> :
        <Icon className="size-5 text-muted-foreground" aria-hidden />}
      {preview?.duration ? (
        <span className="font-mono-broadcast absolute bottom-1 right-1 rounded-sm bg-[#0f110f] px-1 text-[11px] text-soft-white">
          {formatDuration(preview.duration)}
        </span>
      ) : null}
    </span>
  );
}

/** The four groups that have waited longest for a review, with a stage filter. */
export function ExecutiveReviewPanel({ rows, now, className }: { rows: ReviewQueueRow[] | null; now: Date; className?: string }) {
  const [filter, setFilter] = useState("all");
  const matches = rows?.filter((row) => filter === "all" || (filter === "mine" ? row.forViewer : row.stage === filter)) ?? [];
  const shown = matches.slice(0, 4);
  return (
    <Panel
      id="home-review"
      title="Review queue"
      titleAs="h2"
      status={rows ? <span aria-live="polite" className="text-sm text-muted-foreground">{matches.length}</span> : null}
      padding="none"
      className={className}
      actions={
        rows?.length ? (
          <NativeSelect
            size="sm"
            aria-label="Filter review queue"
            className="max-w-48 border-transparent bg-fill pr-8 font-medium hover:bg-fill-hover [field-sizing:content]"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          >
            <option value="all">All stages</option>
            <option value="mine">Needs you</option>
            {[...new Set(rows.map((row) => row.stage))].map((stage) => <option key={stage}>{stage}</option>)}
          </NativeSelect>
        ) : null
      }
      footer={matches.length > shown.length ? <MoreLink hidden={matches.length - shown.length} href="/groups" /> : null}
    >
      {!rows ? <PanelError>Couldn’t load the groups. Reload to try again.</PanelError> :
        !shown.length ? <EmptyLine>Nothing waiting for review in this view.</EmptyLine> : (
        <ul aria-label="Review queue" className={HOME_LIST_CLASS}>
          {shown.map((row) => {
            const deadline = deadlineSoonTag(row.dueAt, now);
            const age = row.waitingSince && waitingAge(new Date(row.waitingSince), now);
            return (
              <li key={row.key}>
                <Link
                  href={row.href as never}
                  className="flex items-start gap-3 rounded-lg p-3 transition-colors hover:bg-well focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:items-center sm:gap-4"
                >
                  <Preview key={row.preview?.versionId} preview={row.preview} />
                  <div className="grid min-w-0 flex-1 items-center gap-x-6 gap-y-1.5 sm:grid-cols-[minmax(0,1fr)_auto]">
                    <div className="min-w-0 break-words">
                      <h3 className="text-[15px] font-medium leading-snug">{row.topic}</h3>
                      <p className="mt-0.5 text-[13px] text-muted-foreground">{[row.cycleLabel, row.members].filter(Boolean).join(" · ")}</p>
                      <p className="mt-0.5 text-[13px] text-muted-foreground">Waiting on {row.waitingOn}{age && ` for ${age}`}</p>
                    </div>
                    <div className="flex min-w-0 flex-wrap gap-x-3 gap-y-1 sm:w-44 sm:flex-col">
                      <StatusTag tone={row.forViewer ? "warning" : "neutral"} wrap>{row.stage}</StatusTag>
                      {row.forViewer && <span className="text-[13px] text-muted-foreground sm:pl-3.5">Needs you</span>}
                      {deadline && <StatusTag tone={deadline.tone}>{deadline.label}</StatusTag>}
                    </div>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
