"use client";

import type { ReactNode } from "react";
import { Panel } from "@/components/kit/panel";
import { ProgressBar } from "@/components/kit/progress";
import { ClampText, LABEL_CLASS, NewTag } from "@/components/grades/grade-parts";
import { formatHours, weightLabel } from "@/components/grades/grade-math";
import { OTHER_BODY_CLASS, OTHER_LIVESTREAM_CLASS, OTHER_PORTFOLIO_CLASS } from "@/components/grades/grades-layout";
import { LIVESTREAM_SEEN_KEY, PORTFOLIO_SEEN_KEY } from "@/components/grades/grades-seen";
import { useClassPolicy } from "@/components/class-policy-provider";
import { gradeWeights } from "@/src/lib/grading";
import { livestreamMaxPoints, livestreamProgress } from "@/src/lib/livestream";
import { cn } from "@/src/lib/utils";

/**
 * Livestream credit and the end-of-semester portfolio, in one card (the old Other tab): stacked on
 * phones, side by side from md. The band above already shows their combined total, so each part
 * leads with its own details and keeps its points on the label row.
 */
export function GradesOther({
  livestreamPoints,
  livestreamHours,
  requiredHours,
  managedLivestreams,
  portfolioPoints,
  portfolioFeedback,
  newKeys,
  className
}: {
  livestreamPoints: number | null;
  livestreamHours: number;
  requiredHours: number;
  /** Appointed livestream managers are graded on managed livestreams; null for everyone else. */
  managedLivestreams?: number | null;
  portfolioPoints: number | null;
  portfolioFeedback: string;
  newKeys: ReadonlySet<string>;
  /** Grid placement from the Overview (grades-layout.ts). */
  className?: string;
}) {
  const policy = useClassPolicy();
  const livestreamMax = livestreamMaxPoints(policy);
  const progress = livestreamProgress({ hours: livestreamHours, requiredHours, managedCount: managedLivestreams });
  const done = formatHours(progress.done);
  const required = formatHours(progress.required);
  const weights = gradeWeights(policy.grading);
  const portfolioWeight = weightLabel(weights.portfolio);
  const packagesWeight = weightLabel(weights.packages);
  return (
    <Panel
      id="grades-other"
      title="Livestream & portfolio"
      titleAs="h2"
      className={cn("scroll-mt-20", className)}
      bodyClassName={OTHER_BODY_CLASS}
    >
      <section aria-labelledby="grades-livestream-label" className={OTHER_LIVESTREAM_CLASS}>
        <PartHeader
          id="grades-livestream-label"
          label="Livestream"
          isNew={newKeys.has(LIVESTREAM_SEEN_KEY)}
          points={<Points value={livestreamPoints} max={livestreamMax} />}
        />
        <ProgressBar
          value={progress.done}
          max={Math.max(progress.required, 1)}
          label={progress.unit === "managed" ? "Managed livestreams completed" : "Livestream hours completed"}
          className="mt-3"
        />
        <p className="mt-2 text-xs leading-snug text-muted-foreground">
          {progress.unit === "managed"
            ? `${done}/${required} managed livestreams completed, counted in Packages (${packagesWeight}). As a livestream manager, full credit is ${required} managed livestreams (${livestreamMax} points, ${livestreamMax / progress.required} each).`
            : `${done}/${required} hours completed, counted in Packages (${packagesWeight}). Full credit is ${required} hours (${livestreamMax} points, ${policy.grading.livestream.pointsPerHour} per hour). Partial hours scale linearly.`}
        </p>
      </section>

      <section aria-labelledby="grades-portfolio-label" className={OTHER_PORTFOLIO_CLASS}>
        <PartHeader
          id="grades-portfolio-label"
          label="Portfolio"
          isNew={newKeys.has(PORTFOLIO_SEEN_KEY)}
          points={<Points value={portfolioPoints} max={policy.grading.portfolioPoints} />}
        />
        <p className="mt-2 text-xs leading-snug text-muted-foreground">
          {portfolioPoints === null
            ? `Not graded yet. The ${portfolioWeight} portfolio weight is dropped until it is marked.`
            : `Counts as ${portfolioWeight} of the semester grade.`}
        </p>
        {portfolioFeedback.trim() ? (
          <ClampText text={portfolioFeedback} lines={4} className="mt-3 text-sm text-foreground" />
        ) : null}
      </section>
    </Panel>
  );
}

/** Caps label (+ New tag) on the left, mono points on the right, on one 24px line. */
function PartHeader({ id, label, isNew, points }: { id: string; label: string; isNew: boolean; points: ReactNode }) {
  return (
    <div className="flex min-h-6 items-center gap-2">
      <h3 id={id} className={LABEL_CLASS}>
        {label}
      </h3>
      {isNew ? <NewTag /> : null}
      <span className="ml-auto shrink-0">{points}</span>
    </div>
  );
}

function Points({ value, max }: { value: number | null; max: number }) {
  return (
    <span className="font-mono-broadcast text-base font-medium leading-tight tabular-nums">
      <span className={value === null ? "text-muted-foreground" : "text-foreground"}>{value ?? "—"}</span>
      <span className="text-sm text-muted-foreground"> / {max}</span>
    </span>
  );
}
