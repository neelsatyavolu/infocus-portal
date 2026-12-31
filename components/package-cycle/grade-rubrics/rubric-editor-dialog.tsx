"use client";

import { useCallback, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { InlineError } from "@/components/kit/alert";
import { canAnimate, FOLD_MS, RevealValue, SPRING, SPRING_MS } from "@/components/kit/motion";
import { Spinner } from "@/components/kit/spinner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  RUBRIC_CRITERIA_MAX,
  RUBRIC_DESCRIPTION_MAX,
  RUBRIC_LABEL_MAX,
  RUBRIC_NAME_MAX,
  rubricInputSchema,
  type Rubric,
  type RubricInput
} from "@/src/lib/grading-rubrics";

type DraftRow = { id: string; label: string; description: string; points: string };

function newId() {
  return `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

function rowsFrom(rubric: Rubric | null): DraftRow[] {
  if (!rubric) return [{ id: newId(), label: "", description: "", points: "" }];
  return rubric.criteria.map((criterion) => ({
    id: criterion.id,
    label: criterion.label,
    description: criterion.description,
    points: String(criterion.maxPoints)
  }));
}

function foldRow(row: HTMLLIElement, direction: "in" | "out") {
  const shut = { height: "0px", paddingTop: "0px", opacity: 0, overflow: "hidden" };
  const full = { height: `${row.offsetHeight}px`, paddingTop: getComputedStyle(row).paddingTop, opacity: 1, overflow: "hidden" };
  return row.animate(direction === "in" ? [shut, full] : [full, shut], {
    duration: direction === "in" ? SPRING_MS : FOLD_MS,
    easing: direction === "in" ? SPRING : "ease-out",
    fill: direction === "out" ? "forwards" : "none"
  });
}

function foldIn(row: HTMLLIElement | null) {
  if (!row || !canAnimate()) return;
  const animation = foldRow(row, "in");
  return () => animation.cancel();
}

/**
 * Build or edit a custom rubric: a name and up to 12 categories, each with points and what earns
 * them. `source` is the rubric being edited (custom) or copied (a preset, saved as a new one).
 */
export function RubricEditorDialog({
  open,
  onOpenChange,
  source,
  partMax,
  onSave
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  source: Rubric | null;
  partMax: number;
  /** `id` null creates a new rubric. */
  onSave: (input: RubricInput, id: string | null) => Promise<Rubric>;
}) {
  const editingId = source && !source.preset ? source.id : null;
  const [name, setName] = useState(() => (source ? (source.preset ? `${source.name} (my copy)` : source.name) : ""));
  const [rows, setRows] = useState<DraftRow[]>(() => rowsFrom(source));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [addedId, setAddedId] = useState<string | null>(null);
  /** A removed row stays while it folds away, but no longer counts. */
  const [leavingId, setLeavingId] = useState<string | null>(null);
  const kept = rows.filter((row) => row.id !== leavingId);

  const total = kept.reduce((sum, row) => sum + (Number(row.points) || 0), 0);

  function updateRow(id: string, patch: Partial<DraftRow>) {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  }

  function addRow() {
    const id = newId();
    setRows((current) => [...current, { id, label: "", description: "", points: "" }]);
    setAddedId(id);
  }

  function removeRow(id: string) {
    setRows(kept);
    setLeavingId(id);
  }

  const foldAway = useCallback((element: HTMLLIElement | null) => {
    if (!element) return;
    const drop = () => {
      setRows((current) => current.filter((row) => row.id !== leavingId));
      setLeavingId(null);
    };
    if (!canAnimate()) {
      drop();
      return;
    }
    const animation = foldRow(element, "out");
    animation.onfinish = drop;
    return () => animation.cancel();
  }, [leavingId]);

  async function save() {
    const parsed = rubricInputSchema.safeParse({
      name,
      criteria: kept.map((row) => ({
        id: row.id,
        label: row.label,
        description: row.description,
        maxPoints: row.points.trim() === "" ? Number.NaN : Number(row.points)
      }))
    });
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      setError(issue?.code === "invalid_type" ? "Every category needs points." : (issue?.message ?? "Check the rubric."));
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onSave(parsed.data, editingId);
      onOpenChange(false);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save the rubric.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{editingId ? "Edit rubric" : "New rubric"}</DialogTitle>
          <DialogDescription>
            Points can add up to anything: the score is scaled to quality out of {partMax}. Only you see your rubrics.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-sm font-medium text-foreground">Name</span>
            <Input value={name} maxLength={RUBRIC_NAME_MAX} onChange={(event) => setName(event.target.value)} />
          </label>

          {/* The gap between rows is each row's own top padding, so it folds with the row. */}
          <ol className="-mt-3">
            {rows.map((row) => {
              const index = row.id === leavingId ? rows.indexOf(row) : kept.indexOf(row);
              return (
                <li
                  key={row.id}
                  ref={row.id === leavingId ? foldAway : row.id === addedId ? foldIn : undefined}
                  inert={row.id === leavingId}
                  className="pt-3"
                >
                  <div className="space-y-2 rounded-lg bg-well p-3">
                    <div className="flex items-end gap-2">
                      <label className="min-w-0 flex-1 space-y-1.5">
                        <span className="text-[13px] text-muted-foreground">Category {index + 1}</span>
                        <Input
                          value={row.label}
                          maxLength={RUBRIC_LABEL_MAX}
                          placeholder="NAT sound"
                          onChange={(event) => updateRow(row.id, { label: event.target.value })}
                        />
                      </label>
                      <label className="w-16 space-y-1.5 sm:w-24">
                        <span className="text-[13px] text-muted-foreground">Points</span>
                        <Input
                          inputMode="decimal"
                          value={row.points}
                          className="font-mono-broadcast tabular-nums"
                          onChange={(event) => updateRow(row.id, { points: event.target.value })}
                        />
                      </label>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Remove category ${index + 1}`}
                        disabled={kept.length === 1}
                        onClick={() => removeRow(row.id)}
                      >
                        <Trash2 aria-hidden />
                      </Button>
                    </div>
                    <Textarea
                      value={row.description}
                      maxLength={RUBRIC_DESCRIPTION_MAX}
                      rows={2}
                      className="field-sizing-content min-h-[4.25rem]"
                      placeholder="What earns full points"
                      aria-label={`What earns full points in category ${index + 1}`}
                      onChange={(event) => updateRow(row.id, { description: event.target.value })}
                    />
                  </div>
                </li>
              );
            })}
          </ol>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Button type="button" variant="outline" disabled={kept.length >= RUBRIC_CRITERIA_MAX} onClick={addRow}>
                <Plus aria-hidden />
                Add category
              </Button>
              <span className="text-sm text-muted-foreground">
                Total <span className="tabular-nums text-foreground">{total}</span> points
              </span>
            </div>
            <RevealValue value={error} className="pt-3">
              {(message) => <InlineError>{message}</InlineError>}
            </RevealValue>
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" disabled={saving} onClick={() => void save()}>
            {saving ? <Spinner /> : null}
            {saving ? "Saving…" : "Save rubric"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
