"use client";

import { useState } from "react";
import { Copy, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { InlineError } from "@/components/kit/alert";
import { Disclosure } from "@/components/kit/disclosure";
import { useRememberedState } from "@/components/kit/remembered-state";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { RubricEditorDialog } from "@/components/package-cycle/grade-rubrics/rubric-editor-dialog";
import { useRubrics } from "@/components/package-cycle/grade-rubrics/use-rubrics";
import { BALANCED_PRESET, rubricQuality, rubricTotal, type Rubric } from "@/src/lib/grading-rubrics";

type Member = { userId: string; name: string | null; email: string | null };
type ScoreDraft = Record<string, string>;

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function memberLabel(member: Member) {
  return member.name?.trim() || member.email || "Member";
}

function toScores(draft: ScoreDraft): Record<string, number | null> {
  return Object.fromEntries(
    Object.entries(draft).map(([id, value]) => [id, value.trim() === "" ? null : Number(value)])
  );
}

/**
 * Score a member's quality against a rubric (a preset or one of the viewer's own), then put the
 * result in that member's Quality box. Tallies stay on this page; only the quality number is saved.
 */
export function RubricScorer({
  members,
  partMax,
  onApply
}: {
  /** Members this executive can still score. */
  members: Member[];
  partMax: number;
  onApply: (memberUserId: string, quality: number) => void;
}) {
  const rubrics = useRubrics(true);
  const [rubricId, setRubricId] = useRememberedState("package-stages:rubric:v1", BALANCED_PRESET.id, isString);
  const [memberId, setMemberId] = useState(members[0]?.userId ?? "");
  const [drafts, setDrafts] = useState<Record<string, ScoreDraft>>({});
  const [editing, setEditing] = useState<{ source: Rubric | null } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const rubric = rubrics.all.find((candidate) => candidate.id === rubricId) ?? BALANCED_PRESET;
  const member = members.find((candidate) => candidate.userId === memberId) ?? members[0];
  if (!member) return null;
  const target = member;

  const draftKey = `${rubric.id}:${member.userId}`;
  const draft = drafts[draftKey] ?? {};
  const quality = rubricQuality(rubric.criteria, toScores(draft), partMax);
  const invalid = rubric.criteria.find((criterion) => {
    const value = draft[criterion.id]?.trim();
    if (!value) return false;
    const score = Number(value);
    return !Number.isFinite(score) || score < 0 || score > criterion.maxPoints;
  });

  function setScore(criterionId: string, value: string) {
    setDrafts((current) => ({ ...current, [draftKey]: { ...(current[draftKey] ?? {}), [criterionId]: value } }));
  }

  function apply() {
    if (quality == null || invalid) return;
    onApply(target.userId, quality);
    toast.success(`Quality ${quality} for ${memberLabel(target)}. Save my scores to keep it.`);
  }

  async function confirmDelete() {
    try {
      setDeleteError(null);
      await rubrics.remove(rubric.id);
      setRubricId(BALANCED_PRESET.id);
      setDeleting(false);
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : "Could not delete the rubric.");
      throw error;
    }
  }

  return (
    <Disclosure summary="Score quality with a rubric" storageKey="package-stages:rubric-open:v1">
      <div className="space-y-4">
        <div className="flex flex-wrap items-end gap-2">
          <label className="min-w-48 flex-1 space-y-1.5">
            <span className="text-[13px] text-muted-foreground">Rubric</span>
            <NativeSelect value={rubric.id} onChange={(event) => setRubricId(event.target.value)}>
              <optgroup label="Presets">
                {rubrics.all
                  .filter((option) => option.preset)
                  .map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.name}
                    </option>
                  ))}
              </optgroup>
              {rubrics.mine.length > 0 ? (
                <optgroup label="My rubrics">
                  {rubrics.mine.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.name}
                    </option>
                  ))}
                </optgroup>
              ) : null}
            </NativeSelect>
          </label>
          <label className="min-w-40 flex-1 space-y-1.5">
            <span className="text-[13px] text-muted-foreground">Member</span>
            <NativeSelect value={member.userId} onChange={(event) => setMemberId(event.target.value)}>
              {members.map((option) => (
                <option key={option.userId} value={option.userId}>
                  {memberLabel(option)}
                </option>
              ))}
            </NativeSelect>
          </label>
          <div className="flex gap-1">
            {rubric.preset ? (
              <Button type="button" variant="ghost" onClick={() => setEditing({ source: rubric })}>
                <Copy aria-hidden />
                Copy and edit
              </Button>
            ) : (
              <>
                <Button type="button" variant="ghost" onClick={() => setEditing({ source: rubric })}>
                  <Pencil aria-hidden />
                  Edit
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Delete ${rubric.name}`}
                  onClick={() => setDeleting(true)}
                >
                  <Trash2 aria-hidden />
                </Button>
              </>
            )}
            <Button type="button" variant="ghost" onClick={() => setEditing({ source: null })}>
              <Plus aria-hidden />
              New
            </Button>
          </div>
        </div>

        {rubrics.loadError ? <InlineError>{rubrics.loadError}</InlineError> : null}

        <ul className="divide-y divide-border rounded-md border border-border">
          {rubric.criteria.map((criterion) => (
            <li key={criterion.id} className="flex items-start gap-3 px-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-foreground">{criterion.label}</p>
                {criterion.description ? (
                  <p className="text-[13px] leading-snug text-muted-foreground">{criterion.description}</p>
                ) : null}
              </div>
              <label className="flex shrink-0 items-center gap-1.5 text-sm text-muted-foreground">
                <Input
                  inputMode="decimal"
                  aria-label={`${criterion.label} score out of ${criterion.maxPoints}`}
                  value={draft[criterion.id] ?? ""}
                  className="h-8 w-16 text-right font-mono-broadcast tabular-nums"
                  onChange={(event) => setScore(criterion.id, event.target.value)}
                />
                <span className="font-mono-broadcast tabular-nums">/ {criterion.maxPoints}</span>
              </label>
            </li>
          ))}
        </ul>

        {invalid ? <InlineError>{`${invalid.label} must be between 0 and ${invalid.maxPoints}.`}</InlineError> : null}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            Quality{" "}
            <span className="font-mono-broadcast tabular-nums text-foreground">
              {quality ?? "—"} / {partMax}
            </span>
            {rubricTotal(rubric.criteria) !== partMax ? ` (scaled from ${rubricTotal(rubric.criteria)} points)` : null}
          </p>
          <Button type="button" variant="outline" disabled={quality == null || Boolean(invalid)} onClick={apply}>
            Use for {memberLabel(member)}
          </Button>
        </div>
      </div>

      {editing ? (
        <RubricEditorDialog
          open
          onOpenChange={(open) => {
            if (!open) setEditing(null);
          }}
          source={editing.source}
          partMax={partMax}
          onSave={async (input, id) => {
            const saved = await rubrics.save(input, id);
            setRubricId(saved.id);
            return saved;
          }}
        />
      ) : null}
      <ConfirmDialog
        open={deleting}
        onOpenChange={(open) => {
          setDeleting(open);
          if (!open) setDeleteError(null);
        }}
        title={`Delete ${rubric.name}?`}
        description="Scores you already saved stay as they are."
        confirmLabel="Delete rubric"
        busyLabel="Deleting…"
        error={deleteError}
        onConfirm={confirmDelete}
      />
    </Disclosure>
  );
}
