import { SegmentNav } from "@/components/kit/segment-nav";
import { DueTag, StatusTag } from "@/components/kit/status-tag";
import { formatDueTagLabel, formatShortDueDate, shortStageLabel, stageDueDays, stageDueTone } from "@/components/home/home-format";
import { stageAction, stageDoneLabel, type HomeStageStep } from "@/src/lib/home-stages";

/** Spoken after the stage name; the current stage is announced by aria-current instead. */
const SR_STATE: Record<HomeStageStep["tone"], string> = {
  done: "",
  current: "",
  locked: ", later"
};

/** Locked stages show the upcoming deadline but cannot be opened from Home. */
export function StageSteps({ steps }: { steps: HomeStageStep[] }) {
  return (
    <SegmentNav
      ariaLabel="Package stages"
      columns={4}
      className="max-sm:[&_li>*]:px-3 [&_li>*]:rounded-lg [&_li>*]:bg-well [&_li>a:hover]:bg-selected [&_li>[aria-current]]:bg-selected"
      items={steps.map((step) => {
        const done = step.tone === "done";
        const action = stageAction(step.status);
        const days = done ? null : stageDueDays(step.dueDate);
        const date = done ? null : formatShortDueDate(step.dueDate);
        const fullDue = done ? null : formatDueTagLabel(step.dueDate);
        return {
          key: step.key,
          href: step.tone === "locked" ? undefined : step.href,
          state: step.tone,
          title: fullDue ? `${step.label} · ${fullDue}` : step.label,
          label: (
            <>
              <span aria-hidden>{shortStageLabel(step.key)}</span>
              <span className="sr-only">{`${step.label}${SR_STATE[step.tone]}`}</span>
            </>
          ),
          tag: action && !done ? (
            <StatusTag tone={step.status === "needs-revisions" ? "danger" : "review"} size="sm" wrap>{action}</StatusTag>
          ) : done ? (
            <StatusTag tone="success" size="sm">
              {stageDoneLabel(step.status)}
            </StatusTag>
          ) : days !== null ? (
            <DueTag days={days} tone={stageDueTone(days)} size="sm" />
          ) : undefined,
          meta: done || action ? undefined : (date ?? "No due date")
        };
      })}
    />
  );
}
