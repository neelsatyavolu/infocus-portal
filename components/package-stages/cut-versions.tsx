"use client";

import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { MediaThumb } from "@/components/kit/media";
import { useRememberedState } from "@/components/kit/remembered-state";
import { StatusTag } from "@/components/kit/status-tag";
import { Button, buttonVariants } from "@/components/ui/button";
import { CommentCount, StageVideo, stageReviewHref } from "@/components/package-stages/stage-video";
import { CutDownloadButton } from "@/components/package-stages/cut-download-button";
import type { StageMediaCard } from "@/components/package-stages/types";
import { cutTileReviewStatus } from "@/src/lib/group-tile-status";
import { Reveal, RevealValue } from "@/components/kit/motion";
import { cn } from "@/src/lib/utils";

function isBoolean(value: unknown): value is boolean {
  return typeof value === "boolean";
}

function CutStatus({
  item,
  reviewStage,
  remainingExecutiveSignoffs
}: {
  item: StageMediaCard;
  reviewStage: 1 | 2 | 3 | null;
  remainingExecutiveSignoffs?: number;
}) {
  const status = cutTileReviewStatus({
    approvalStatus: item.approvalStatus,
    reviewStage,
    approvedInStage: item.approvedInStage,
    remainingExecutiveSignoffs
  });
  return <StatusTag tone={status.tone}>{status.label}</StatusTag>;
}

/**
 * Initial Cut versions: the newest plays in place with Open review (no tag: the stage bar and the
 * header already name its status), or on Groups a "Current" row with Watch here. Earlier versions
 * are compact rows with their own result (the newest shows by default; the rest fold behind
 * "Show older versions", remembered per browser).
 */
export function CutVersions({
  media,
  rowId,
  collapsePlayer = false
}: {
  /** Newest first. */
  media: StageMediaCard[];
  /** The package row: every stored version gets a Download. */
  rowId?: string | null;
  /**
   * Producers on Groups open the review from the decision bar, so the newest version is a row
   * like the others ("Current") and its player folds behind Watch here (remembered per browser).
   */
  collapsePlayer?: boolean;
}) {
  const [showOlder, setShowOlder] = useRememberedState("package-stages:older-versions:v1", false, isBoolean);
  const [watchHere, setWatchHere] = useRememberedState("package-stages:watch-here:v1", false, isBoolean);
  const [latest, ...earlier] = media;
  if (!latest) return null;
  if (collapsePlayer) {
    const href = stageReviewHref(latest, true);
    return (
      <div className="space-y-3">
        <div className="flex min-h-14 min-w-0 items-center gap-x-3 gap-y-1 rounded-lg bg-well px-3 py-2 max-sm:flex-wrap">
          <MediaThumb src={latest.thumbnailUrl} size="sm" />
          <span className="flex min-w-0 flex-1 flex-col gap-1 max-sm:basis-[calc(100%-6rem)] sm:flex-row sm:items-center sm:gap-3">
            <span className="min-w-0 truncate text-sm font-medium text-foreground sm:flex-1" title={latest.title}>
              {latest.title}
            </span>
            <span className="flex min-w-0 items-center gap-3">
              <StatusTag tone="success">Current</StatusTag>
              <CommentCount count={latest.commentCount} />
            </span>
          </span>
          {rowId ? <CutDownloadButton rowId={rowId} item={latest} compact /> : null}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="shrink-0 max-sm:h-11"
            aria-expanded={watchHere}
            onClick={() => setWatchHere((open) => !open)}
          >
            <ChevronDown aria-hidden className={cn("transition-transform duration-[420ms] ease-spring", watchHere && "rotate-180")} />
            {watchHere ? "Hide player" : "Watch here"}
          </Button>
        </div>
        <RevealValue value={watchHere}>{() => <StageVideo item={latest} title={latest.title} reviewHref={href} />}</RevealValue>
        {earlier.length > 0 ? (
          <EarlierVersions
            rowId={rowId}
            items={earlier}
            showOlder={showOlder}
            onToggleOlder={() => setShowOlder((open) => !open)}
          />
        ) : null}
      </div>
    );
  }
  return (
    <div className="space-y-5">
      <StageVideo item={latest} title={latest.title} reviewHref={stageReviewHref(latest, true)} downloadRowId={rowId} />
      {earlier.length > 0 ? (
        <EarlierVersions
          rowId={rowId}
          items={earlier}
          showOlder={showOlder}
          onToggleOlder={() => setShowOlder((open) => !open)}
        />
      ) : null}
    </div>
  );
}

/** Earlier versions as compact rows with their own review status, the oldest folded away. */
function EarlierVersions({
  rowId,
  items,
  showOlder,
  onToggleOlder
}: {
  rowId?: string | null;
  items: StageMediaCard[];
  showOlder: boolean;
  onToggleOlder: () => void;
}) {
  const [newest, ...older] = items;
  return (
    <div className="space-y-2">
      <h3 className="text-[13px] font-medium text-muted-foreground">Earlier versions</h3>
      <ul>
        <EarlierVersionRow rowId={rowId} item={newest} />
      </ul>
      {older.length > 0 ? (
        <Reveal open={showOlder}>
          <ul className="space-y-2">
            {older.map((item) => (
              <EarlierVersionRow key={item.versionId ?? item.id} rowId={rowId} item={item} />
            ))}
          </ul>
        </Reveal>
      ) : null}
      {older.length > 0 ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="max-sm:h-11"
          aria-expanded={showOlder}
          onClick={onToggleOlder}
        >
          <ChevronDown aria-hidden className={cn("transition-transform duration-[420ms] ease-spring", showOlder && "rotate-180")} />
          {showOlder ? "Hide older versions" : `Show older versions (${older.length})`}
        </Button>
      ) : null}
    </div>
  );
}

function EarlierVersionRow({ rowId, item }: { rowId?: string | null; item: StageMediaCard }) {
  const href = stageReviewHref(item, true);
  return (
    <li className="flex min-h-14 min-w-0 items-center gap-x-3 gap-y-1 rounded-lg bg-well px-3 py-2 max-sm:flex-wrap">
      <MediaThumb src={item.thumbnailUrl} size="sm" />
      <span className="flex min-w-0 flex-1 flex-col gap-1 max-sm:basis-[calc(100%-6rem)] sm:flex-row sm:items-center sm:gap-3">
        <span className="min-w-0 truncate text-sm font-medium text-foreground sm:flex-1" title={item.title}>
          {item.title}
        </span>
        <span className="flex min-w-0 items-center gap-3">
          {/* An older cut's own result only: the package's wait belongs to the current cut. */}
          <CutStatus item={item} reviewStage={null} />
          <CommentCount count={item.commentCount} />
        </span>
      </span>
      {rowId ? <CutDownloadButton rowId={rowId} item={item} compact /> : null}
      {href ? (
        <Link
          href={href as never}
          className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "shrink-0 max-sm:h-11")}
        >
          Review
        </Link>
      ) : null}
    </li>
  );
}
