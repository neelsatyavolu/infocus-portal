"use client";

import Link from "next/link";
import { AlertTriangle, BookOpen, Check, Clock, Hourglass, Lock, type LucideIcon } from "lucide-react";
import { CountBadge, StatusDot } from "@/components/kit/status-tag";
import { LensRing } from "@/components/kit/lens-ring";
import { RevealValue, useGlide } from "@/components/kit/motion";
import { toneTextClass, type StatusTone } from "@/components/kit/tone";
import { buttonVariants } from "@/components/ui/button";
import type { CycleCard } from "@/src/lib/sidebar-nav";
import { CycleSwitch } from "@/components/shell/cycle-card";
import { PREFETCH_PAGE_ON_HOVER } from "@/components/shell/nav-link-prefetch";
import { useWarmPages } from "@/components/shell/use-warm-pages";
import { stageStatusLabel, stageStatusTone } from "@/components/package-stages/stage-status";
import { useStageChanges } from "@/components/package-stages/use-stage-changes";
import type { StageCommentUnread } from "@/src/lib/package-stage-comments";
import type { CycleStageStatus } from "@/src/lib/package-stage-status";
import { cn } from "@/src/lib/utils";

type StageSlug = "brainstorming" | "a-roll" | "initial-cut" | "final-cut";

const STAGES: Array<{ slug: StageSlug; label: string }> = [
  { slug: "brainstorming", label: "Brainstorming" },
  { slug: "a-roll", label: "A-roll/B-roll" },
  { slug: "initial-cut", label: "Initial Cut" },
  { slug: "final-cut", label: "Final Cut" }
];

const STATUS_ICON: Partial<Record<CycleStageStatus, LucideIcon>> = {
  approved: Check,
  "stage-1-approved": Check,
  queued: Check,
  "needs-revisions": AlertTriangle,
  submitted: Clock,
  "stage-2": Clock,
  "stage-3": Clock,
  locked: Lock
};

/** Status words in the stage bar: green when done, danger for revisions, amber when waiting on a reviewer. */
function wordTone(status: CycleStageStatus): StatusTone {
  if (status === "submitted") return "warning";
  if (status === "pending" || status === "locked") return "muted";
  return stageStatusTone(status);
}

/** The open stage or page. */
const ACTIVE = "bg-selected";

const LOCKED_HINT = "Unlocks when the previous stage is approved";

type Utility = { href: string; label: string; icon: LucideIcon; active: boolean; count?: number };

function UtilityRowLink({ href, label, icon: Icon, active, count }: Utility) {
  return (
    <Link
      href={href as never}
      {...PREFETCH_PAGE_ON_HOVER}
      aria-current={active ? "page" : undefined}
      className={cn(
        buttonVariants({ variant: "ghost", size: "sm" }),
        "h-11 px-2 sm:px-3 xl:h-auto xl:min-h-10 xl:w-full xl:justify-start xl:gap-1.5 xl:px-1.5",
        active ? cn(ACTIVE, "text-foreground") : "text-muted-foreground"
      )}
    >
      <Icon aria-hidden className="h-4 w-4" />
      {label}
      {count ? <CountBadge count={count} tone="neutral" srLabel={`${count} awaiting`} className="xl:ml-auto" /> : null}
    </Link>
  );
}

export function PackageStageNav({
  cycle,
  pathname,
  unlocked,
  statuses,
  unread,
  remainingExecutiveSignoffs,
  extensionRequestsAwaiting,
  showExtensionRequests,
  viewer
}: {
  cycle: CycleCard | null;
  pathname: string;
  unlocked: { "a-roll": boolean; "initial-cut": boolean; "final-cut": boolean } | null;
  statuses: Record<StageSlug, CycleStageStatus> | null;
  unread: StageCommentUnread | null;
  remainingExecutiveSignoffs: number | null;
  extensionRequestsAwaiting: number;
  showExtensionRequests: boolean;
  /**
   * The signed-in (or viewed-as) email: keeps each person's "changed since your last visit" record
   * apart. Without it the record is shared by everyone who uses this browser.
   */
  viewer?: string | null;
}) {
  const activeSlug = STAGES.find((stage) => pathname.startsWith(`/${stage.slug}`))?.slug ?? null;
  const changed = useStageChanges(statuses, activeSlug, viewer);
  const strip = useGlide<HTMLOListElement>();
  const utilities: Utility[] = [
    { href: "/information", label: "Cycle guide", icon: BookOpen, active: pathname.startsWith("/information") },
    ...(showExtensionRequests
      ? [
          {
            href: "/extension-requests",
            label: "Extension requests",
            icon: Hourglass,
            active: pathname.startsWith("/extension-requests"),
            count: extensionRequestsAwaiting
          }
        ]
      : [])
  ];
  const openStages = STAGES.filter(({ slug }) => slug === "brainstorming" || unlocked?.[slug]);
  useWarmPages([...openStages.map(({ slug }) => `/${slug}`), ...utilities.map(({ href }) => href)], pathname);

  return (
    <nav aria-label="Package stages" className="min-w-0 xl:sticky xl:top-[calc(var(--app-header-h,0px)+2rem)] xl:flex xl:max-h-[calc(100dvh-var(--app-header-h,0px)-6rem)] xl:flex-col xl:overflow-y-auto">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 xl:contents">
        <div className="flex flex-wrap items-center gap-x-3 xl:mb-4">
          <span className="text-xl font-semibold">My package</span>
          {/* The cycle arrives after the page: unfold the switch so the stages glide down. */}
          <div className="max-w-full xl:w-full">
            <RevealValue value={cycle?.cycleChoices} className="max-xl:py-1 xl:pt-3">
              {(choices) => <CycleSwitch choices={choices} current={cycle?.cycleNumber ?? null} />}
            </RevealValue>
          </div>
        </div>
        <div className="flex flex-wrap gap-1 xl:order-last xl:mt-3 xl:flex-col xl:items-start">
          {utilities.map((utility) => <UtilityRowLink key={utility.href} {...utility} />)}
        </div>
      </div>
      <ol ref={strip} className="glide grid min-w-0 shrink-0 grid-cols-2 gap-1 rounded-xl bg-card p-1.5 sm:grid-cols-4 xl:grid-cols-1">
        {STAGES.map((stage, index) => {
          const locked = stage.slug !== "brainstorming" && !unlocked?.[stage.slug];
          const active = stage.slug === activeSlug;
          const status = statuses?.[stage.slug];
          const count = unread?.[stage.slug] ?? 0;
          const Icon = status ? STATUS_ICON[status] : undefined;
          const detail = cycle?.stages[index]?.detail;
          const word = status === "pending" && detail ? detail : status
            ? stageStatusLabel(status, stage.slug === "initial-cut" ? remainingExecutiveSignoffs : null)
            : null;
          const tone = status ? wordTone(status) : "muted";
          const isChanged = changed.has(stage.slug) && !active;

          const marks = (where: string) =>
            isChanged || count > 0 ? (
              <span className={cn("flex shrink-0 items-center gap-1.5", where)}>
                {isChanged ? <StatusDot tone="new" label="Status changed since your last visit" /> : null}
                <CountBadge count={count} srLabel={`${count} unread`} />
              </span>
            ) : null;
          const body = (
            <>
              <span
                className={cn(
                  "flex min-w-0 items-center gap-1.5 pl-[22px] text-[13px] leading-none",
                  tone === "muted" ? "text-muted-foreground" : "text-subtle"
                )}
              >
                {word && <span className="min-w-0 break-words leading-tight">{word}</span>}
                {marks("ml-auto sm:hidden")}
              </span>
              <span className="flex min-w-0 items-center gap-2">
                {Icon ? (
                  <Icon aria-hidden className={cn("size-3.5 shrink-0", toneTextClass(tone))} />
                ) : (
                  <LensRing value={active ? 0.5 : 0} className={cn("size-3.5", active ? "text-accent" : "text-muted-foreground")} />
                )}
                <span
                  className={cn(
                    "min-w-0 flex-1 break-words text-sm font-medium",
                    active ? "text-foreground" : locked ? "text-muted-foreground" : "text-foreground"
                  )}
                >
                  {stage.label}
                </span>
                {marks("max-sm:hidden")}
              </span>
            </>
          );
          const className = cn(
            "relative flex h-full min-h-[60px] min-w-0 flex-col-reverse justify-center gap-1.5 rounded-md px-3 py-2.5 transition-colors",
            !active && !locked && "hover:bg-well",
            locked && "cursor-not-allowed"
          );
          return (
            <li key={stage.slug} data-on={active ? "" : undefined} className="min-w-0 rounded-md">
              {locked ? (
                <span className={className} aria-disabled="true" title={LOCKED_HINT}>
                  {body}
                  <span className="sr-only">{`. ${LOCKED_HINT}.`}</span>
                </span>
              ) : (
                <Link
                  href={`/${stage.slug}` as never}
                  className={className}
                  title={word ? `${stage.label} · ${word}` : stage.label}
                  aria-current={active ? "page" : undefined}
                >
                  {body}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
