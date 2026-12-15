"use client";

import type { TotalsAdjustments } from "@/src/lib/grade-editor-csv";
import { gradeScoreInput, parseGradeScore } from "@/src/lib/grade-score";
import { useClassPolicy } from "@/components/class-policy-provider";
import { livestreamRequiredHours } from "@/src/lib/livestream";
import { cn } from "@/src/lib/utils";
import type { TotalsCycleEntry, TotalsRow } from "./grade-editor-types";
import { clampNonNegative, nextCycleOverrides } from "./grade-editor-utils";
import { MONO_FIELD, ScoreInput } from "./grade-editor-table";
import { cycleNumberInSemester } from "@/src/lib/package-grades";

/**
 * Total-view inputs shared by the desktop table and the phone sheet. Every edit here is
 * temporary (this page and the CSV only), except Livestream, which saves to the real grade.
 */

type Size = "sm" | "touch";
type Update = (patch: Partial<TotalsAdjustments>) => void;

function studentLabel(row: TotalsRow) {
  return row.name ?? "Student";
}

/**
 * One cycle: the official score (read-only), or a dashed temporary override. A missed cycle's
 * 0 can be overridden too (what-if); its box shows the official 0 in red until something is typed.
 */
export function CycleTotalField({
  row,
  entry,
  adjustments,
  update,
  size = "sm"
}: {
  row: TotalsRow;
  entry: TotalsCycleEntry;
  adjustments: TotalsAdjustments;
  update: Update;
  size?: Size;
}) {
  const finalCutMax = useClassPolicy().grading.packages.finalCutPoints;
  const override = adjustments.cycleOverrides[entry.cycleNumber];
  const onChange = (raw: string) => {
    const nextOverrides = nextCycleOverrides(adjustments.cycleOverrides, entry.cycleNumber, raw, finalCutMax);
    if (nextOverrides) update({ cycleOverrides: nextOverrides });
  };
  if (entry.missing && entry.totalPoints !== null) {
    return (
      <ScoreInput
        label={`${studentLabel(row)} Cycle ${cycleNumberInSemester(entry.cycleNumber)} what-if score`}
        value={override ?? ""}
        max={null}
        dashed
        size={size}
        placeholder={String(entry.totalPoints)}
        className="placeholder:text-danger"
        navKey={`total-cycle-${entry.cycleNumber}`}
        title="No approved Final Cut by the deadline. Type a temporary what-if score for this page and the CSV; clear it to restore 0"
        onChange={onChange}
      />
    );
  }
  if (entry.totalPoints !== null) {
    return (
      <span
        className={cn(
          "grid w-12 place-items-center font-mono-broadcast text-[13px] font-medium tabular-nums text-foreground",
          size === "touch" ? "h-10" : "h-8"
        )}
      >
        {entry.totalPoints}
      </span>
    );
  }
  return (
    <ScoreInput
      label={`${studentLabel(row)} Cycle ${cycleNumberInSemester(entry.cycleNumber)} score`}
      value={override ?? gradeScoreInput(entry.finalCutState ?? null)}
      max={null}
      dashed
      size={size}
      navKey={`total-cycle-${entry.cycleNumber}`}
      title="Temporary score for this page and the CSV. Enter points, - for ungraded, or \ for exempt"
      onChange={onChange}
    />
  );
}

export function CheckInsTotalField({
  row,
  adjustments,
  checkInMax,
  update,
  size = "sm"
}: {
  row: TotalsRow;
  adjustments: TotalsAdjustments;
  checkInMax: number;
  update: Update;
  size?: Size;
}) {
  return (
    <ScoreInput
      label={`${studentLabel(row)} checkIns score`}
      value={gradeScoreInput(adjustments.checkIns)}
      max={checkInMax}
      size={size}
      navKey="total-checkins"
      onChange={(raw) => {
        const score = parseGradeScore(raw, checkInMax);
        if (score !== undefined) update({ checkIns: score });
      }}
    />
  );
}

/**
 * "x/8 hrs" completed, then the livestream score. Saved on blur to the student's real grade for
 * this semester (may exceed the max, 40 by default); clearing it goes back to the hours-based score.
 */
export function LivestreamField({
  row,
  adjustments,
  update,
  onSave,
  size = "sm"
}: {
  row: TotalsRow;
  adjustments: TotalsAdjustments;
  update: Update;
  onSave: () => void;
  size?: Size;
}) {
  const policy = useClassPolicy();
  const requiredHours = livestreamRequiredHours(policy);
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        className="whitespace-nowrap font-mono-broadcast text-[11px] tabular-nums text-muted-foreground"
        title={`${row.livestreamHours}/${requiredHours} hours completed`}
      >
        {row.livestreamHours}/{requiredHours} hrs
      </span>
      <ScoreInput
        label={`${studentLabel(row)} livestream score`}
        value={gradeScoreInput(adjustments.livestream)}
        max={null}
        size={size}
        navKey="total-livestream"
        title="Saves to the student's grade when you leave the box. Can be above the max. Clear it to go back to the hours-based score"
        onBlur={onSave}
        onChange={(raw) => {
          // No cap: producers can award more than the max (e.g. for extra hours).
          const score = parseGradeScore(raw, Number.MAX_SAFE_INTEGER);
          if (score !== undefined && score !== "EXEMPT") update({ livestream: score });
        }}
      />
    </span>
  );
}

/** Extra credit: earned / possible. */
export function ExtraField({
  row,
  adjustments,
  update,
  size = "sm"
}: {
  row: TotalsRow;
  adjustments: TotalsAdjustments;
  update: Update;
  size?: Size;
}) {
  return (
    <span className="inline-flex items-center gap-1">
      <ScoreInput
        label={`${studentLabel(row)} extraPoints score`}
        value={gradeScoreInput(adjustments.extraPoints)}
        max={null}
        width="w-10"
        size={size}
        placeholder="0"
        navKey="total-extra"
        onChange={(raw) => {
          const score = parseGradeScore(raw, Number.MAX_SAFE_INTEGER);
          if (score !== undefined) update({ extraPoints: score });
        }}
      />
      <span className="font-mono-broadcast text-xs text-muted-foreground">/</span>
      <input
        aria-label={`${studentLabel(row)} extra points possible`}
        value={adjustments.extraMax}
        inputMode="numeric"
        onChange={(event) => update({ extraMax: clampNonNegative(event.target.value) })}
        className={cn(MONO_FIELD, "w-10 shrink-0 px-1 text-center", size === "touch" ? "h-10 text-base md:text-[13px]" : "h-8")}
        placeholder="0"
      />
    </span>
  );
}
