"use client";

import Link from "next/link";
import { AlertTriangle, BookOpen, Check, Clock, Hourglass, Lock, type LucideIcon } from "lucide-react";
import { CountBadge, StatusDot } from "@/components/kit/status-tag";
import { toneTextClass, type StatusTone } from "@/components/kit/tone";
import { buttonVariants } from "@/components/ui/button";
import type { CycleCard } from "@/src/lib/sidebar-nav";
import { CycleSwitch } from "@/components/shell/cycle-card";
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

/** The open stage or page: the same 8% green tint everywhere (follows --brand-green in Light mode). */
const ACTIVE_TINT = "bg-brand-green/8";

/** In the strip, the open page also gets Groups' 2px green underline (the cell must be `relative`). */
const ACTIVE = cn(
  ACTIVE_TINT,
  "after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-[var(--brand-green)]"
);

const LOCKED_HINT = "Unlocks when the previous stage is approved";

type Utility = { href: string; label: string; icon: LucideIcon; active: boolean; count?: number };

function UtilityRowLink({ href, label, icon: Icon, active, count }: Utility) {
  return (
    <Link
      href={href as never}
      aria-current={active ? "page" : undefined}
      className={cn(
        buttonVariants({ variant: "ghost", size: "sm" }),
        "h-10 px-2 sm:px-3 xl:h-auto xl:min-h-10 xl:w-full xl:justify-start xl:whitespace-normal xl:px-2 xl:text-left",
        active ? cn(ACTIVE_TINT, "font-semibold text-foreground") : "text-muted-foreground"
      )}
    >
      <Icon aria-hidden className={cn("h-4 w-4", active && "text-[var(--brand-green)]")} />
      {label}
      {count ? <CountBadge count={count} tone="neutral" srLabel={`${count} awaiting`} /> : null}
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

  return (
    <nav aria-label="Package stages" className="min-w-0 xl:sticky xl:top-[calc(var(--app-header-h,0px)+2rem)] xl:flex xl:max-h-[calc(100dvh-var(--app-header-h,0px)-6rem)] xl:flex-col xl:overflow-y-auto">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 xl:contents">
        <div className="flex flex-wrap items-center gap-3 xl:mb-4">
          <span className="text-xl font-semibold tracking-tight">My package</span>
          {cycle?.cycleChoices && <CycleSwitch choices={cycle.cycleChoices} current={cycle.cycleNumber} />}
        </div>
        <div className="flex flex-wrap gap-1 xl:order-last xl:mt-3 xl:flex-col xl:items-start">
          {utilities.map((utility) => <UtilityRowLink key={utility.href} {...utility} />)}
        </div>
      </div>
      <ol className="grid min-w-0 shrink-0 grid-cols-2 border border-border bg-card sm:grid-cols-4 xl:grid-cols-1">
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
                  "flex min-w-0 items-center gap-1.5 text-[11px] font-medium uppercase leading-none tracking-[0.11em]",
                  toneTextClass(tone)
                )}
              >
                <span className="font-mono-broadcast tabular-nums text-muted-foreground">{index + 1}</span>
                {Icon ? <Icon aria-hidden className="h-3 w-3 shrink-0" /> : null}
                {word && <span className="min-w-0 break-words leading-tight">{word}</span>}
                {marks("ml-auto normal-case tracking-normal sm:hidden")}
              </span>
              <span className="flex min-w-0 items-center gap-1.5">
                <span
                  className={cn(
                    "min-w-0 flex-1 break-words text-sm lg:max-xl:text-base",
                    active ? "font-semibold text-foreground" : locked ? "text-muted-foreground" : "text-foreground"
                  )}
                >
                  {stage.label}
                </span>
                {marks("max-sm:hidden")}
              </span>
            </>
          );
          const className = cn(
            "relative flex min-h-[72px] min-w-0 flex-col-reverse justify-center gap-1.5 px-3 py-2 transition-colors lg:max-xl:px-5",
            active ? ACTIVE : !locked && "hover:bg-[var(--ink-3)]",
            locked && "cursor-not-allowed"
          );
          return (
            <li key={stage.slug} className="min-w-0 border-border max-sm:even:border-l max-sm:[&:nth-child(n+3)]:border-t sm:max-xl:[&:not(:first-child)]:border-l xl:border-t xl:first:border-t-0">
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
