"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Clock3, MessageSquareText, Users } from "lucide-react";
import { Alert } from "@/components/kit/alert";
import { Disclosure } from "@/components/kit/disclosure";
import { ProgressBar } from "@/components/kit/progress";
import { Panel } from "@/components/kit/panel";
import { MetricStrip } from "@/components/kit/stat-tile";
import { StatusTag } from "@/components/kit/status-tag";
import type { StatusToneInput } from "@/components/kit/tone";
import { ASSOCIATE_STAGE_LABELS, type AssociatePerformance, type AssociateStageSample } from "@/src/lib/associate-performance";

function formatResponseTime(hours: number | null) {
  if (hours === null) return "—";
  if (hours < 1) return `${Math.max(0, Math.round(hours * 60))}m`;
  return hours < 48 ? `${Math.round(hours * 10) / 10}h` : `${Math.round(hours / 24 * 10) / 10}d`;
}

/** A group stage page; initial-cut reviews open Stage 1. */
export function associateStageHref(rowId: string, stage: string) {
  return `/groups/${rowId}/${stage === "initial-cut" ? "initial-stage-1" : stage}`;
}

/** "Initial cut" rather than the raw slug; unknown stages show as given. */
export function associateStageLabel(stage: string) {
  return (ASSOCIATE_STAGE_LABELS as Record<string, string>)[stage] ?? stage;
}

function sampleStatus(sample: AssociateStageSample) {
  if (sample.respondedAt && !sample.submittedAt) return "Reviewed · timing unknown";
  if (sample.historicalUnknown) return "Reviewer unknown";
  if (sample.feedbackAt && sample.submittedAt) {
    return formatResponseTime((Date.parse(sample.feedbackAt) - Date.parse(sample.submittedAt)) / 3_600_000);
  }
  if (sample.respondedAt) return "Approved · no written feedback";
  return "Awaiting review";
}

function milestoneTag(milestone: { complete: boolean; dueAt?: string | null }, now: number): { label: string; tone: StatusToneInput } {
  if (milestone.complete) return { label: "Complete", tone: "success" };
  if (!milestone.dueAt) return { label: "Unscheduled", tone: "neutral" };
  return Date.parse(milestone.dueAt) > now ? { label: "Not due", tone: "neutral" } : { label: "Pending", tone: "warning" };
}

function ScoreBreakdown({ associate }: { associate: AssociatePerformance }) {
  const metrics = associate.metrics;
  const items = [
    { label: "AI feedback quality", weight: 25, value: associate.quality.score, detail: "Specific, actionable, reasoned, constructive feedback" },
    { label: "Group progress", weight: 25, value: associate.progress.score, detail: "Completed milestones that are due, averaged across groups" },
    { label: "Responsiveness", weight: 25, value: metrics.responsiveness, detail: "First written feedback within 48 hours" },
    { label: "Review coverage", weight: 10, value: metrics.reviewCoverage, detail: "Submitted stages with an attributed response" },
    { label: "Group feedback", weight: 10, value: associate.groupFeedback.score, detail: "Anonymous group ratings of helpfulness, communication and support" },
    { label: "Feedback coverage", weight: 5, value: metrics.feedbackCoverage, detail: "Eligible groups with written feedback" }
  ];
  return (
    <Panel title="Score breakdown" titleAs="h3" padding="lg">
      <ul className="grid gap-x-8 gap-y-5 lg:grid-cols-2">
        {items.map((item) => (
          <li key={item.label}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0">
                {item.label}
                <span className="ml-2 text-[13px] text-muted-foreground">{item.weight}% weight</span>
              </span>
              <span className="text-[13px] tabular-nums">
                {item.value === null ? "—" : `${Math.round(item.value)}%`}
              </span>
            </div>
            <ProgressBar value={item.value} tone="success" label={item.label} />
            <p className="mt-1.5 text-[13px] text-muted-foreground">{item.detail}</p>
          </li>
        ))}
      </ul>
      <Disclosure summary="How this score works" className="mt-3" bodyClassName="space-y-2 text-[13px] leading-relaxed text-muted-foreground">
        <p className="max-w-prose">
          Response time runs from when the group submits brainstorming (doc and three proofs), its first A-roll/B-roll clip, or
          initial cut v1, to this associate&apos;s first written feedback: a comment, or a review or approval with a note. An approval
          with no note ends the wait but has no response time. Unanswered work has a 48-hour grace period. Hours include nights
          and weekends. The median counts work still waiting past the grace period at its wait so far, and leaves out stages whose
          upload time is an estimate.
        </p>
        <p className="max-w-prose">
          The score combines the six components above. Missing components are excluded and the available weights are rescaled to 100;
          the result is labeled provisional. No feedback on eligible reviews gives quality zero; no eligible work is unscored. More
          comments do not earn extra points. Current assignments determine the groups shown; past reassignments are not reconstructed.
        </p>
        <p className="max-w-prose">
          Older upload times are estimates. Approvals without attribution are excluded. Verified comments and approvals still count
          toward coverage when submission timing is missing; only response speed is unavailable. Missing timing is excluded from
          responsiveness. {metrics.unknown} {metrics.unknown === 1 ? "stage has" : "stages have"} incomplete history.
        </p>
      </Disclosure>
    </Panel>
  );
}

/** Overview tab of the Associates view: review habits, score parts, evidence and due milestones. */
export function AssociatesOverview({ associate }: { associate: AssociatePerformance }) {
  const metrics = associate.metrics;
  // When the overview opened: milestones due after it say Not due.
  const [now] = useState(() => Date.now());
  return (
    <div className="space-y-4">
      <MetricStrip
        columns={3}
        items={[
          { key: "median", label: "Median response", value: formatResponseTime(metrics.medianHours), icon: Clock3 },
          {
            key: "verified",
            label: "Verified reviews",
            value: metrics.reviewed === 0 && metrics.unknown > 0 ? "—" : String(metrics.reviewed),
            icon: MessageSquareText
          },
          {
            key: "awaiting",
            label: "Known awaiting review",
            value: metrics.pending === 0 && metrics.unknown > 0 ? "—" : String(metrics.pending),
            icon: Users
          }
        ]}
      />

      {metrics.unknown > 0 || metrics.missingTiming > 0 ? (
        <Alert tone="neutral" compact>
          {metrics.reviewed} verified reviews. {metrics.missingTiming} lack submission timing; {metrics.unknown} other stages lack
          review history. Missing records do not mean no work was done.
        </Alert>
      ) : null}
      {metrics.overdue > 0 ? (
        <Alert tone="warning" compact>
          {metrics.overdue} stage {metrics.overdue === 1 ? "review has" : "reviews have"} waited at least 48 hours.
        </Alert>
      ) : null}

      <ScoreBreakdown associate={associate} />

      <Panel title="Review evidence" titleAs="h3" count={associate.samples.length} padding="lg">
        {associate.samples.length === 0 ? (
          <p className="text-sm text-muted-foreground">No reviewable work in this cycle yet.</p>
        ) : (
          <ul className="space-y-2">
            {associate.samples.map((sample) => (
              <li key={`${sample.rowId}:${sample.stage}`} className="flex min-h-14 justify-between gap-x-3 gap-y-1 rounded-lg max-sm:flex-col sm:items-center bg-well px-4 py-2.5">
                <div className="min-w-0">
                  <Link
                    href={associateStageHref(sample.rowId, sample.stage) as never}
                    className="inline-flex max-w-full items-center gap-1 text-sm font-medium hover:text-subtle"
                  >
                    <span className="line-clamp-2 sm:line-clamp-1">{sample.topic}</span>
                    <ArrowUpRight aria-hidden className="h-3.5 w-3.5 shrink-0" />
                  </Link>
                  <p className="text-[13px] text-muted-foreground">
                    {ASSOCIATE_STAGE_LABELS[sample.stage]}
                    {sample.estimated ? " · estimated timing" : ""}
                  </p>
                </div>
                <span className="shrink-0 text-[13px] text-muted-foreground">{sampleStatus(sample)}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title="Group progress" titleAs="h3" count={associate.progress.groups.length} padding="lg">
        <p className="mb-3 max-w-prose text-[13px] leading-relaxed text-muted-foreground">
          Current milestone completion, not proof of individual impact. Future and undated milestones are excluded. Approved extensions
          move the final-cut deadline. Student effort and later reviewer decisions also affect progress.
        </p>
        {associate.progress.groups.length === 0 ? (
          <p className="text-sm text-muted-foreground">No assigned groups in this cycle.</p>
        ) : (
          <ul className="space-y-2">
            {associate.progress.groups.map((group) => (
              <li key={group.rowId} className="space-y-2 rounded-lg bg-well px-4 py-3">
                <div className="flex justify-between gap-x-3 gap-y-0.5 text-sm max-sm:flex-col sm:items-baseline">
                  <span className="line-clamp-2 min-w-0 font-medium sm:line-clamp-1">{group.topic}</span>
                  <span className="shrink-0 text-[13px] text-muted-foreground">
                    {group.completed}/{group.due} due milestones
                  </span>
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1">
                  {group.milestones.map((milestone) => {
                    const tag = milestoneTag(milestone, now);
                    return (
                      <StatusTag key={milestone.label} tone={tag.tone}>
                        {milestone.label} · {tag.label}
                      </StatusTag>
                    );
                  })}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
