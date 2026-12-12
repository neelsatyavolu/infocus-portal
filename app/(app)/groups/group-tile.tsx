"use client";

import { memo } from "react";
import Link from "next/link";
import { CalendarClock, ChevronRight, Hourglass } from "lucide-react";
import { StatusTag } from "@/components/kit/status-tag";
import type { StatusToneInput } from "@/components/kit/tone";
import { StageTrack } from "@/components/groups/stage-track";
import { maxCheckInPointsPerCycle } from "@/src/lib/package-stages";
import { useClassPolicy } from "@/components/class-policy-provider";
import { cn } from "@/src/lib/utils";
import ApprovePitchButton from "./approve-pitch-button";
import GroupNotesButton from "./group-notes-button";
import type { GroupRowView } from "./group-row-model";

type Tag = { key: string; label: string; tone: StatusToneInput };

/** The tile's own status first; a grade the viewer still owes leads, a neutral grade state trails. */
export function tileTags(view: GroupRowView): Tag[] {
  const status: Tag = { key: "status", label: view.tileStatus.label, tone: view.tileStatus.tone };
  const schedule: Tag[] = view.schedule ? [{ key: "schedule", label: view.schedule.label, tone: view.schedule.tone }] : [];
  const grades: Tag[] = view.gradesPill ? [{ key: "grades", label: view.gradesPill.label, tone: view.gradesPill.tone }] : [];
  const gradeOwed = view.gradesPill?.tone === "warn";
  return gradeOwed
    ? [...grades, status, ...schedule]
    : [status, ...schedule, ...grades];
}

/** "Initial Cut Version 3 Needs Revisions" → "Initial Cut V3 Needs Revisions". */
export function shortVersionLabel(label: string) {
  return label.replace(/\bVersion (\d+)\b/, "V$1");
}

/** On a narrow tile, a cut's "Version 3" shortens to "V3" so the tag leaves room beside it. */
function TagLabel({ label }: { label: string }) {
  const short = shortVersionLabel(label);
  if (short === label) return label;
  return (
    <>
      <span className="@max-[28rem]:hidden">{label}</span>
      <span className="hidden @max-[28rem]:inline">{short}</span>
    </>
  );
}

/** The title stretches over the tile. Notes and Approve pitch stay above its link layer. */
function GroupTileBase({
  view,
  onNotesSaved,
  onPitchApproved
}: {
  view: GroupRowView;
  onNotesSaved: (rowId: string, value: string) => void;
  onPitchApproved: (rowId: string) => void;
}) {
  const checkInMax = maxCheckInPointsPerCycle(useClassPolicy().grading);
  const rowId = view.row.id;
  const canNotes = Boolean(rowId && view.canNotes);
  const canApprovePitch = Boolean(rowId && view.canApprovePitch);
  return (
    <article
      className={cn(
        "relative flex h-full min-w-0 flex-col gap-4 border border-border p-4 transition-colors hover:bg-[var(--ink-3)] sm:p-5",
        view.attention === "waiting" ? "bg-transparent" : "bg-card",
        view.attention === "needed" && "border-brand-green/60"
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="break-words text-lg font-semibold leading-tight tracking-[-0.01em]">
            {view.href ? (
              <Link
                href={view.href as never}
                data-group-tile=""
                className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
              >
                {view.topic}
              </Link>
            ) : view.topic}
          </h3>
          <p className="mt-1 break-words text-sm text-[var(--ink-text)]">{view.memberNames}</p>
          <p className="mt-1 break-words text-[13px] text-muted-foreground">
            AP {view.apName} <span className="mx-1" aria-hidden>·</span> EP {view.epName}
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-brand-green">
          <span className="sr-only">Stage </span>
          {view.pendingLabel}
          {view.href ? <ChevronRight className="size-4" aria-hidden /> : null}
        </span>
      </div>

      <StageTrack segments={view.segments} className="mt-auto" />

      <div className="@container flex min-w-0 flex-wrap items-center gap-2">
        {tileTags(view).map((tag) => (
          <StatusTag key={tag.key} tone={tag.tone} title={tag.label} wrap>
            <TagLabel label={tag.label} />
          </StatusTag>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-border pt-3 text-[13px] text-muted-foreground">
        <span>
          Check-ins <span className="font-mono-broadcast tabular-nums text-foreground">{view.checkIns}/{checkInMax}</span>
        </span>
        {view.extensionLabel ? (
          <span className="inline-flex items-center gap-1">
            <Hourglass className="h-3.5 w-3.5" aria-hidden />
            {view.extensionLabel}
          </span>
        ) : null}
        {view.nextDueLabel ? (
          <span className="inline-flex items-center gap-1">
            <CalendarClock className="h-3.5 w-3.5" aria-hidden />
            {view.nextDueLabel}
          </span>
        ) : null}
        {canNotes || canApprovePitch ? (
          <div className="relative z-10 ml-auto flex shrink-0 items-center gap-2">
            {rowId && canNotes ? (
              <GroupNotesButton
                rowId={rowId}
                topic={view.row.groupTopic}
                hasNotes={Boolean(view.row.possibleIdeas?.trim())}
                onSaved={(value) => onNotesSaved(rowId, value)}
              />
            ) : null}
            {rowId && canApprovePitch ? (
              <ApprovePitchButton rowId={rowId} onApproved={() => onPitchApproved(rowId)} />
            ) : null}
          </div>
        ) : null}
      </div>
    </article>
  );
}

export const GroupTile = memo(GroupTileBase);
