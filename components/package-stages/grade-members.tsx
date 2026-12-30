"use client";

import { StatusTag } from "@/components/kit/status-tag";
import { TableShell } from "@/components/kit/data-table";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { FinalCutMemberGradeData } from "@/components/package-cycle/final-cut-grade-card";
import {
  automaticPenaltyLabel,
  formatPts,
  memberGradeSummary,
  penaltyTriggerLabel,
  percentOf,
  typedTotal,
  type GradeDraft
} from "@/components/package-stages/grade-helpers";
import { firstName, personLabel } from "@/components/package-stages/types";
import { useClassPolicy } from "@/components/class-policy-provider";
import { LATE_PENALTY_OVERRIDE_PERCENTS } from "@/src/lib/package-extensions";
import { finalCutPartMax } from "@/src/lib/package-final-cut-scores";
import { cn } from "@/src/lib/utils";

export type MemberGradeRowsProps = {
  members: FinalCutMemberGradeData[];
  canGrade: boolean;
  viewerUserId: string;
  draft: GradeDraft;
  onDraftChange: (memberUserId: string, next: { quality: string; effort: string }) => void;
  savingPenaltyFor: string | null;
  onPenaltyChange: (memberUserId: string, percent: number | null) => void;
};

const EMPTY_ENTRY = { quality: "", effort: "" };
const LABEL = "block leading-tight text-[13px] font-medium text-muted-foreground";

function PartInput({
  value,
  onChange,
  label,
  max,
  touch = false
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  /** Highest quality or effort score (half the policy's final cut points). */
  max: number;
  /** Cards: full height and width. */
  touch?: boolean;
}) {
  return (
    <Input
      value={value}
      onChange={(event) => onChange(event.target.value)}
      inputMode="decimal"
      placeholder={`0–${max}`}
      aria-label={label}
      className={cn("px-2 font-mono-broadcast tabular-nums", touch ? "h-control" : "h-control-sm w-20 text-right")}
    />
  );
}

/** Each executive producer's score for one member, so graders can see each other's numbers. */
function GraderScores({
  member,
  viewerUserId,
  scoredOnly = false
}: {
  member: FinalCutMemberGradeData;
  viewerUserId: string;
  /** Leave out "not scored" graders (the waiting-on line already names them). */
  scoredOnly?: boolean;
}) {
  const graders = scoredOnly
    ? member.graderScores.filter((grader) => grader.quality != null && grader.effort != null)
    : member.graderScores;
  if (graders.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1" aria-label="Scores by executive producer">
      {graders.map((grader) => {
        const scored = grader.quality != null && grader.effort != null;
        return (
          <li key={grader.userId} className={scored ? "text-foreground" : "text-muted-foreground"}>
            <span className="text-muted-foreground">
              {firstName(grader.name)}
              {grader.userId === viewerUserId ? " (you)" : ""}
            </span>{" "}
            {scored ? (
              <span className="font-mono-broadcast tabular-nums">
                {formatPts(grader.quality)} + {formatPts(grader.effort)} ={" "}
                {formatPts((grader.quality ?? 0) + (grader.effort ?? 0))}
              </span>
            ) : (
              "not scored"
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Average / waiting-on line and each EP's scores, under a member. */
function MemberDetail({
  member,
  viewerUserId,
  compact = false
}: {
  member: FinalCutMemberGradeData;
  viewerUserId: string;
  compact?: boolean;
}) {
  const revisionCapPercent = useClassPolicy().grading.packages.revisionCapPercent;
  return (
    <div className={cn("space-y-1 leading-snug text-muted-foreground", compact ? "text-xs" : "text-[13px]")}>
      <p>{memberGradeSummary(member, revisionCapPercent)}</p>
      <GraderScores member={member} viewerUserId={viewerUserId} scoredOnly={compact} />
    </div>
  );
}

/** The late penalty this member will get; execs can replace the automatic one. */
function LatePenalty({
  member,
  canEdit,
  saving,
  onChange,
  touch = false
}: {
  member: FinalCutMemberGradeData;
  canEdit: boolean;
  saving: boolean;
  onChange: (percent: number | null) => void;
  touch?: boolean;
}) {
  const name = personLabel(member);
  const effective = percentOf(member.penaltyMultiplier);
  if (!canEdit) {
    return (
      <span className="text-sm text-subtle">
        {effective > 0 ? `−${effective}%` : "None"}
        {member.latePenaltyPercent != null ? (
          <span className="text-muted-foreground"> · set by an executive producer</span>
        ) : null}
      </span>
    );
  }
  return (
    <Select
      value={member.latePenaltyPercent == null ? "auto" : String(member.latePenaltyPercent)}
      onValueChange={(value) => onChange(value === "auto" ? null : Number(value))}
      disabled={saving}
    >
      <SelectTrigger
        className={cn("min-w-0", touch ? "h-control w-full text-base md:text-sm" : "h-control-sm w-44 text-sm")}
        aria-label={`${name} late penalty`}
      >
        <SelectValue>{penaltyTriggerLabel(member)}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="auto">Automatic ({automaticPenaltyLabel(member)})</SelectItem>
        {LATE_PENALTY_OVERRIDE_PERCENTS.map((percent) => (
          <SelectItem key={percent} value={String(percent)}>
            −{percent}%
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Members who scored 75% or more before a second revision keep that grade. */
function LockedTag() {
  return <StatusTag tone="neutral">Keeps grade · not revising</StatusTag>;
}

/** Wide screens: one row per member (inputs, totals, penalty) with a muted detail row under it. */
export function MemberGradeTable({
  members,
  canGrade,
  viewerUserId,
  draft,
  onDraftChange,
  savingPenaltyFor,
  onPenaltyChange
}: MemberGradeRowsProps) {
  const { grading } = useClassPolicy();
  const finalMax = grading.packages.finalCutPoints;
  const partMax = finalCutPartMax(grading);
  return (
    <TableShell caption="Member grades" tableClassName="[&_tbody_tr:hover]:bg-transparent">
      <thead>
        <tr>
          <th scope="col">Member</th>
          {canGrade ? (
            <>
              <th scope="col" className="text-right!">
                Quality /{partMax}
              </th>
              <th scope="col" className="text-right!">
                Effort /{partMax}
              </th>
              <th scope="col" className="text-right!">
                Yours /{finalMax}
              </th>
            </>
          ) : null}
          <th scope="col" className="text-right!">
            Official /{finalMax}
          </th>
          <th scope="col">Late penalty</th>
        </tr>
      </thead>
      <tbody>
        {members.map((member) => {
          const name = personLabel(member);
          const entry = draft[member.userId] ?? EMPTY_ENTRY;
          const total = typedTotal(entry, partMax);
          const editable = canGrade && !member.locked;
          return [
            <tr key={member.userId} className="[&>td]:border-b-0!">
              <td className="min-w-0">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <span className="truncate font-medium text-foreground">{name}</span>
                  {member.locked ? <LockedTag /> : null}
                </div>
              </td>
              {canGrade ? (
                <>
                  <td className="text-right">
                    {editable ? (
                      <PartInput
                        max={partMax}
                        value={entry.quality}
                        onChange={(value) => onDraftChange(member.userId, { ...entry, quality: value })}
                        label={`${name} quality score`}
                      />
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                  <td className="text-right">
                    {editable ? (
                      <PartInput
                        max={partMax}
                        value={entry.effort}
                        onChange={(value) => onDraftChange(member.userId, { ...entry, effort: value })}
                        label={`${name} effort score`}
                      />
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                  <td className="text-right font-mono-broadcast tabular-nums text-foreground">
                    {editable && total != null ? total.toFixed(1) : "—"}
                  </td>
                </>
              ) : null}
              <td className="text-right font-mono-broadcast font-medium tabular-nums text-foreground">
                {formatPts(member.officialPoints)}
              </td>
              <td>
                <LatePenalty
                  member={member}
                  canEdit={canGrade}
                  saving={savingPenaltyFor === member.userId}
                  onChange={(percent) => onPenaltyChange(member.userId, percent)}
                />
              </td>
            </tr>,
            <tr key={`${member.userId}-detail`}>
              <td colSpan={canGrade ? 6 : 3} className="pt-0!">
                <MemberDetail member={member} viewerUserId={viewerUserId} />
              </td>
            </tr>
          ];
        })}
      </tbody>
    </TableShell>
  );
}

/** Phones and narrow screens: one box per member with full-size inputs and a full-width penalty picker. */
export function MemberGradeCards({
  members,
  canGrade,
  viewerUserId,
  draft,
  onDraftChange,
  savingPenaltyFor,
  onPenaltyChange
}: MemberGradeRowsProps) {
  const { grading } = useClassPolicy();
  const finalMax = grading.packages.finalCutPoints;
  const partMax = finalCutPartMax(grading);
  return (
    <ul className="space-y-2">
      {members.map((member) => {
        const name = personLabel(member);
        const entry = draft[member.userId] ?? EMPTY_ENTRY;
        const total = typedTotal(entry, partMax);
        const editable = canGrade && !member.locked;
        return (
          <li key={member.userId} className="min-w-0 space-y-3 rounded-lg bg-well p-4">
            <div className="flex min-w-0 items-start justify-between gap-3">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <span className="truncate font-medium text-foreground">{name}</span>
                {member.locked ? <LockedTag /> : null}
              </div>
              <div className="shrink-0 text-right">
                <div className={LABEL}>Official</div>
                <div className="font-mono-broadcast text-base font-medium tabular-nums text-foreground">
                  {formatPts(member.officialPoints)} <span className="text-[13px] text-muted-foreground">/ 50</span>
                </div>
              </div>
            </div>
            {editable ? (
              <div className="grid grid-cols-3 items-end gap-3">
                <label className="min-w-0 space-y-1">
                  <span className={LABEL}>Quality /{partMax}</span>
                  <PartInput
                    max={partMax}
                    touch
                    value={entry.quality}
                    onChange={(value) => onDraftChange(member.userId, { ...entry, quality: value })}
                    label={`${name} quality score`}
                  />
                </label>
                <label className="min-w-0 space-y-1">
                  <span className={LABEL}>Effort /{partMax}</span>
                  <PartInput
                    max={partMax}
                    touch
                    value={entry.effort}
                    onChange={(value) => onDraftChange(member.userId, { ...entry, effort: value })}
                    label={`${name} effort score`}
                  />
                </label>
                <div className="min-w-0 space-y-1">
                  <div className={LABEL}>Yours /{finalMax}</div>
                  <div className="flex h-control items-center font-mono-broadcast tabular-nums text-foreground">
                    {total == null ? "—" : total.toFixed(1)}
                  </div>
                </div>
              </div>
            ) : null}
            <div className="space-y-1">
              <div className={LABEL}>Late penalty</div>
              <LatePenalty
                touch
                member={member}
                canEdit={canGrade}
                saving={savingPenaltyFor === member.userId}
                onChange={(percent) => onPenaltyChange(member.userId, percent)}
              />
            </div>
            <MemberDetail member={member} viewerUserId={viewerUserId} />
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Narrow rail: one short row per member. Name and official grade on top, then quality, effort and
 * late penalty side by side, then the scored graders.
 */
export function MemberGradeCompact({
  members,
  canGrade,
  viewerUserId,
  draft,
  onDraftChange,
  savingPenaltyFor,
  onPenaltyChange
}: MemberGradeRowsProps) {
  const partMax = finalCutPartMax(useClassPolicy().grading);
  return (
    <ul className="space-y-2">
      {members.map((member) => {
        const name = personLabel(member);
        const entry = draft[member.userId] ?? EMPTY_ENTRY;
        const editable = canGrade && !member.locked;
        return (
          <li key={member.userId} className="min-w-0 space-y-3 rounded-lg bg-well p-4">
            <div className="flex min-w-0 items-baseline justify-between gap-3">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <span className="truncate font-medium text-foreground">{name}</span>
                {member.locked ? <LockedTag /> : null}
              </div>
              <div className="shrink-0 font-mono-broadcast text-sm tabular-nums text-foreground">
                <span className={cn(LABEL, "mr-2 inline font-sans")}>Official</span>
                {formatPts(member.officialPoints)}
                <span className="text-muted-foreground"> / 50</span>
              </div>
            </div>
            <div
              className={cn(
                "grid items-end gap-2",
                editable ? "grid-cols-2 sm:grid-cols-[5.25rem_5.25rem_minmax(0,1fr)]" : "grid-cols-1"
              )}
            >
              {editable ? (
                <>
                  <label className="min-w-0 space-y-1">
                    <span className={LABEL}>Quality /{partMax}</span>
                    <PartInput
                      max={partMax}
                      touch
                      value={entry.quality}
                      onChange={(value) => onDraftChange(member.userId, { ...entry, quality: value })}
                      label={`${name} quality score`}
                    />
                  </label>
                  <label className="min-w-0 space-y-1">
                    <span className={LABEL}>Effort /{partMax}</span>
                    <PartInput
                      max={partMax}
                      touch
                      value={entry.effort}
                      onChange={(value) => onDraftChange(member.userId, { ...entry, effort: value })}
                      label={`${name} effort score`}
                    />
                  </label>
                </>
              ) : null}
              <div className="min-w-0 space-y-1 max-sm:col-span-full">
                <div className={LABEL}>Late penalty</div>
                <LatePenalty
                  touch
                  member={member}
                  canEdit={canGrade}
                  saving={savingPenaltyFor === member.userId}
                  onChange={(percent) => onPenaltyChange(member.userId, percent)}
                />
              </div>
            </div>
            <MemberDetail member={member} viewerUserId={viewerUserId} compact />
          </li>
        );
      })}
    </ul>
  );
}
