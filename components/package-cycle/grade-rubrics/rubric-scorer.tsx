"use client";

import { useState } from "react";
import { Copy, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { InlineError } from "@/components/kit/alert";
import { Disclosure } from "@/components/kit/disclosure";
import { useRememberedState } from "@/components/kit/remembered-state";
import { RevealValue } from "@/components/kit/motion";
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
 * Score a package's quality against a rubric (a preset or one of the viewer's own), then put the
 * result in every member's Quality box. Tallies stay on this page; only the quality number is saved.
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
  const [drafts, setDrafts] = useState<Record<string, ScoreDraft>>({});
  const [editing, setEditing] = useState<{ source: Rubric | null; open: boolean; opening: number }>({ source: null, open: false, opening: 0 });
  const [deleting, setDeleting] = useState(false);
  const [deletingName, setDeletingName] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const rubric = rubrics.all.find((candidate) => candidate.id === rubricId) ?? BALANCED_PRESET;
  if (members.length === 0) return null;

  const draftKey = rubric.id;
  const draft = drafts[draftKey] ?? {};
  const quality = rubricQuality(rubric.criteria, toScores(draft), partMax);
  const invalid = rubric.criteria.find((criterion) => {
    const value = draft[criterion.id]?.trim();
    if (!value) return false;
    const score = Number(value);
    return !Number.isFinite(score) || score < 0 || score > criterion.maxPoints;
  });

  const applyLabel = members.length === 1 ? memberLabel(members[0]) : `all ${members.length} members`;

  function setScore(criterionId: string, value: string) {
    setDrafts((current) => ({ ...current, [draftKey]: { ...(current[draftKey] ?? {}), [criterionId]: value } }));
  }

  function edit(source: Rubric | null) {
    setEditing((current) => ({ source, open: true, opening: current.opening + 1 }));
  }

  function apply() {
    if (quality == null || invalid) return;
    for (const member of members) onApply(member.userId, quality);
    toast.success(`Quality ${quality} for ${applyLabel}. Save my scores to keep it.`);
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
          <div className="flex gap-1">
            {rubric.preset ? (
              <Button type="button" variant="ghost" onClick={() => edit(rubric)}>
                <Copy aria-hidden />
                Copy and edit
              </Button>
            ) : (
              <>
                <Button type="button" variant="ghost" onClick={() => edit(rubric)}>
                  <Pencil aria-hidden />
                  Edit
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Delete ${rubric.name}`}
                  onClick={() => {
                    setDeletingName(rubric.name);
                    setDeleting(true);
                  }}
                >
                  <Trash2 aria-hidden />
                </Button>
              </>
            )}
            <Button type="button" variant="ghost" onClick={() => edit(null)}>
              <Plus aria-hidden />
              New
            </Button>
          </div>
        </div>

        <RevealValue value={rubrics.loadError}>{(message) => <InlineError>{message}</InlineError>}</RevealValue>

        <ul className="rounded-lg bg-well py-1.5">
          {rubric.criteria.map((criterion) => (
            <li key={criterion.id} className="flex items-start gap-3 px-4 py-2">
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
                  className="h-control-sm w-16 text-right font-mono-broadcast tabular-nums"
                  onChange={(event) => setScore(criterion.id, event.target.value)}
                />
                <span className="font-mono-broadcast tabular-nums">/ {criterion.maxPoints}</span>
              </label>
            </li>
          ))}
        </ul>

        <RevealValue value={invalid}>
          {(criterion) => <InlineError>{`${criterion.label} must be between 0 and ${criterion.maxPoints}.`}</InlineError>}
        </RevealValue>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            Quality{" "}
            <span className="tabular-nums text-foreground">
              {quality ?? "—"} / {partMax}
            </span>
            {rubricTotal(rubric.criteria) !== partMax ? ` (scaled from ${rubricTotal(rubric.criteria)} points)` : null}
          </p>
          <Button type="button" variant="outline" disabled={quality == null || Boolean(invalid)} onClick={apply}>
            Use for {applyLabel}
          </Button>
        </div>
      </div>

      {/* Kept while it closes; each opening starts a fresh draft. */}
      <RubricEditorDialog
        key={editing.opening}
        open={editing.open}
        onOpenChange={(open) => setEditing((current) => ({ ...current, open }))}
        source={editing.source}
        partMax={partMax}
        onSave={async (input, id) => {
          const saved = await rubrics.save(input, id);
          setRubricId(saved.id);
          return saved;
        }}
      />
      <ConfirmDialog
        open={deleting}
        onOpenChange={(open) => {
          setDeleting(open);
          if (!open) setDeleteError(null);
        }}
        title={`Delete ${deletingName}?`}
        description="Scores you already saved stay as they are."
        confirmLabel="Delete rubric"
        busyLabel="Deleting…"
        error={deleteError}
        onConfirm={confirmDelete}
      />
    </Disclosure>
  );
}
