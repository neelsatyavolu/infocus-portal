import Link from "next/link";
import type { ReactNode } from "react";
import { Panel } from "@/components/kit/panel";
import { StatusTag } from "@/components/kit/status-tag";
import { formatHours } from "@/components/home/home-format";
import { StageSteps } from "@/components/home/stage-steps";
import type { HomeStageStep } from "@/src/lib/home-stages";
import type { DashboardExtensionStatus, DashboardUpNext } from "@/src/server/dashboard-data";
import { cn } from "@/src/lib/utils";

function StatCell({ label, href, children }: { label: string; href?: string; children: ReactNode }) {
  return (
    <div
      className={cn(
        "relative flex min-h-14 min-w-0 flex-col gap-1 rounded-lg px-2 py-2 md:px-3",
        href && "transition-colors hover:bg-well"
      )}
    >
      <dt className="truncate text-[13px] font-medium leading-tight text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-sm leading-snug text-foreground">
        {href ? (
          <Link
            href={href as never}
            className="outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring"
          >
            {children}
          </Link>
        ) : (
          children
        )}
      </dd>
    </div>
  );
}

function ExtensionValue({ extension }: { extension: DashboardExtensionStatus }) {
  const pending =
    extension.pending === "awaiting-you" ? (
      <StatusTag tone="warning">Awaiting you</StatusTag>
    ) : extension.pending === "pending" ? (
      <StatusTag tone="neutral">Pending</StatusTag>
    ) : null;

  if (extension.approvedDays <= 0) {
    return pending ?? <span className="text-muted-foreground">None</span>;
  }

  return (
    <>
      +{formatHours(extension.approvedDays)}{" "}
      <span className="text-muted-foreground max-sm:sr-only">{extension.approvedDays === 1 ? "day" : "days"}</span>
      {pending ? <> {pending}</> : null}
    </>
  );
}

/**
 * The student's package progress: the four stages as links in wells, then three facts
 * at the bottom of the card (check-ins, unread feedback, this cycle's approved extension days
 * plus any pending request). The topic and the
 * people are in the page header above it, and the stage strip marks the current stage, so the
 * panel's header is just its name: one title row, like Grade beside it, so both bodies start
 * on one line.
 * The facts line up with the panel's title (the negative margin gives back each cell's padding);
 * phones get the short value text so nothing wraps. `unreadFeedback` and `extension` are null when the snapshot
 * couldn't be loaded (`extension` also when the student is on no group this cycle).
 */
export function MyPackagePanel({
  upNext,
  peopleLine,
  steps,
  unreadFeedback,
  extension,
  className
}: {
  upNext: DashboardUpNext;
  peopleLine: string | null;
  steps: HomeStageStep[];
  unreadFeedback: number | null;
  extension: DashboardExtensionStatus | null;
  className?: string;
}) {
  const current = steps.find((step) => step.tone === "current") ?? null;

  return (
    <Panel
      id="home-my-package"
      title="My package"
      description={peopleLine}
      titleAs="h2"
      className={className}
      bodyClassName="flex flex-col gap-4"
    >
      <StageSteps steps={steps} />
      <dl className="-mx-2 -mb-2 mt-auto grid grid-cols-3 md:-mx-3 md:-mb-3">
        <StatCell label="Check-ins">
          {upNext.checkInsDone} / {upNext.checkInsTotal}
        </StatCell>
        <StatCell label="Feedback" href={current?.href ?? "/brainstorming"}>
          {unreadFeedback === null ? (
            <span className="text-muted-foreground">—</span>
          ) : unreadFeedback > 0 ? (
            <StatusTag tone="success">{`${unreadFeedback} unread`}</StatusTag>
          ) : (
            <span className="text-muted-foreground">
              <span className="sm:hidden">None</span>
              <span className="max-sm:hidden">No unread notes</span>
            </span>
          )}
        </StatCell>
        <StatCell label="Extensions" href="/extension-requests">
          {extension ? <ExtensionValue extension={extension} /> : <span className="text-muted-foreground">—</span>}
        </StatCell>
      </dl>
    </Panel>
  );
}
