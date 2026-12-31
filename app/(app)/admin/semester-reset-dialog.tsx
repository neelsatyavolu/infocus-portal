"use client";

import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { InlineError } from "@/components/kit/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  SEMESTER_RESET_CATEGORIES,
  SEMESTER_RESET_CATEGORY_INFO,
  type SemesterResetCategory,
  semesterCategoryImpliedBy,
  withImpliedSemesterCategories
} from "@/src/lib/semester-reset";

export type Term = 1 | 2;

type Summary = {
  packagesKept: number;
  packagesDeleted: number;
  mediaRemoved: number;
  grades: number;
  extensionRequests: number;
  producerNotes: number;
  cycles: number;
  livestreams: number;
  participation: number;
  shows: number | null;
  driveRecycled?: number;
  driveFailed?: string[];
  blockedReason?: string | null;
};

const CONFIRM_TEXT: Record<Term, string> = { 1: "RESET S1", 2: "RESET S2" };
const NEXT: Record<Term, string> = { 1: "Semester 2's cycles turn on, numbered 1–3.", 2: "Semester 1's cycles turn on for the new year." };

function plural(count: number, one: string, many = `${one}s`) {
  return `${count} ${count === 1 ? one : many}`;
}

/** What each category's count says, from the preview or the result. */
function countLabel(category: SemesterResetCategory, summary: Summary) {
  switch (category) {
    case "packages":
      return plural(summary.packagesDeleted, "package");
    case "videos":
      return plural(summary.mediaRemoved, "video");
    case "grades":
      return plural(summary.grades, "grade");
    case "extensions":
      return plural(summary.extensionRequests, "request");
    case "notes":
      return plural(summary.producerNotes, "note");
    case "cycles":
      return plural(summary.cycles, "cycle");
    case "livestreams":
      return plural(summary.livestreams, "livestream");
    case "participation":
      return plural(summary.participation, "day", "days");
    case "shows":
      return summary.shows === null ? "Drive unavailable" : plural(summary.shows, "show file");
  }
}

/** The counts a reset of `term` would remove; the body mounts each time the dialog opens, so they are fresh. */
function usePreview(term: Term) {
  const [state, setState] = useState<{ summary: Summary | null; error: string | null }>({ summary: null, error: null });
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/admin/reset-semester?term=${term}`, { cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json().catch(() => null);
        if (cancelled) return;
        setState(
          response.ok
            ? { summary: payload.data as Summary, error: null }
            : { summary: null, error: payload?.error?.message ?? "Couldn't count what this reset removes." }
        );
      })
      .catch(() => {
        if (!cancelled) setState({ summary: null, error: "Couldn't count what this reset removes. Check your connection." });
      });
    return () => {
      cancelled = true;
    };
  }, [term]);
  return state;
}

function DeleteRow({
  term,
  category,
  checked,
  lockedBy,
  count,
  disabled,
  onChange
}: {
  term: Term;
  category: SemesterResetCategory;
  checked: boolean;
  lockedBy: SemesterResetCategory | null;
  count: string | null;
  disabled: boolean;
  onChange: (checked: boolean) => void;
}) {
  const info = SEMESTER_RESET_CATEGORY_INFO[category];
  const id = `reset-s${term}-${category}`;
  return (
    <li className="flex gap-3 py-3">
      <Checkbox id={id} checked={checked} disabled={disabled || Boolean(lockedBy)} onCheckedChange={onChange} className="mt-px self-start" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <label htmlFor={id} className="text-sm font-medium text-foreground">
            {info.label}
          </label>
          <span className="text-[13px] text-muted-foreground">{count ?? "…"}</span>
        </div>
        <p className="text-[13px] leading-snug text-muted-foreground">
          {info.detail}
          {lockedBy ? ` Goes with ${SEMESTER_RESET_CATEGORY_INFO[lockedBy].label.toLowerCase()}.` : null}
        </p>
      </div>
    </li>
  );
}

/** Admin → Danger zone → Reset S1/S2: pick what the semester reset removes, see what stays, confirm. */
export function SemesterResetDialog({
  term,
  onClose,
  onReset
}: {
  term: Term | null;
  onClose: () => void;
  onReset: () => Promise<void>;
}) {
  const [resetting, setResetting] = useState(false);
  return (
    <Dialog
      open={term !== null}
      onOpenChange={(next) => {
        if (!next && !resetting) onClose();
      }}
    >
      <DialogContent className="md:max-w-2xl">
        {/* Keyed per semester and mounted per opening, so picks, typed text and counts start fresh. */}
        {term ? (
          <SemesterResetBody key={term} term={term} resetting={resetting} setResetting={setResetting} onClose={onClose} onReset={onReset} />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function SemesterResetBody({
  term,
  resetting,
  setResetting,
  onClose,
  onReset
}: {
  term: Term;
  resetting: boolean;
  setResetting: (resetting: boolean) => void;
  onClose: () => void;
  onReset: () => Promise<void>;
}) {
  const [picked, setPicked] = useState<ReadonlySet<SemesterResetCategory>>(() => new Set(SEMESTER_RESET_CATEGORIES));
  const [confirmInput, setConfirmInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { summary, error: previewError } = usePreview(term);
  const effective = new Set(withImpliedSemesterCategories([...picked]));
  const confirmText = CONFIRM_TEXT[term];

  function toggle(category: SemesterResetCategory, checked: boolean) {
    setPicked((current) => {
      const next = new Set(current);
      if (checked) next.add(category);
      else next.delete(category);
      return next;
    });
  }

  async function reset() {
    setError(null);
    setResetting(true);
    try {
      const response = await fetch("/api/admin/reset-semester", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ term, confirm: confirmText, categories: [...effective] })
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        setError(payload?.error?.message ?? "Failed to reset the semester. Nothing was deleted.");
        return;
      }
      const done = payload.data as Summary;
      const parts = SEMESTER_RESET_CATEGORIES.filter((category) => effective.has(category)).map((category) =>
        countLabel(category, done)
      );
      toast.success(`Semester ${term} reset.${parts.length ? ` Removed ${parts.join(", ")}.` : ""}`);
      if (done.driveFailed?.length) {
        toast.warning(
          `${plural(done.driveFailed.length, "item")} on InFocus Drive couldn't be moved to the Recycle bin. Remove ${done.driveFailed.length === 1 ? "it" : "them"} from Drive by hand.`
        );
      }
      onClose();
      await onReset();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Failed to reset the semester.");
    } finally {
      setResetting(false);
    }
  }

  const blocked = summary?.blockedReason ?? null;
  const canReset = Boolean(summary) && !blocked && confirmInput === confirmText && !resetting;

  return (
    <>
      <DialogHeader>
        <DialogTitle>Reset semester {term}</DialogTitle>
        <DialogDescription>
          {NEXT[term]} Uncheck anything you want to keep. Videos go to Recently deleted and leave InFocus Drive after 7 days;
          everything else is deleted now and can&apos;t be undone.
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-5">
        {blocked ? <InlineError>{blocked}</InlineError> : null}
        {previewError ? <InlineError>{previewError}</InlineError> : null}

        <section aria-labelledby={`reset-s${term}-lost`}>
          <h3 id={`reset-s${term}-lost`} className="text-sm font-semibold text-danger">
            Deleted
          </h3>
          <ul className="divide-y divide-border">
            {SEMESTER_RESET_CATEGORIES.map((category) => (
              <DeleteRow
                key={category}
                term={term}
                category={category}
                checked={effective.has(category)}
                lockedBy={semesterCategoryImpliedBy(category, picked)}
                count={summary ? countLabel(category, summary) : null}
                disabled={resetting}
                onChange={(checked) => toggle(category, checked)}
              />
            ))}
          </ul>
        </section>

        <section aria-labelledby={`reset-s${term}-kept`}>
          <h3 id={`reset-s${term}-kept`} className="text-sm font-semibold text-foreground">
            Stays
          </h3>
          <ul className="mt-2 space-y-1.5">
            {[
              summary && effective.has("packages")
                ? `${plural(summary.packagesKept, "package")} with an unaired Final Cut, on the Publishing Queue`
                : "Packages with a Final Cut, on the Publishing Queue",
              `Each student's final grade, saved ${term === 1 ? "through January 13" : "for 14 days"} (Grade Editor → S${term} grades; students see theirs on Home)`,
              "Members, general producer notes, the calendar and upcoming livestreams"
            ].map((item) => (
              <li key={item} className="flex gap-2 text-[13px] leading-snug text-muted-foreground">
                <Check aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-accent" />
                {item}
              </li>
            ))}
          </ul>
        </section>

        <div className="space-y-2">
          <label htmlFor={`reset-s${term}-confirm`} className="text-sm text-foreground">
            Type <span className="font-mono font-semibold">{confirmText}</span> to enable the button.
          </label>
          <Input
            id={`reset-s${term}-confirm`}
            value={confirmInput}
            onChange={(event) => setConfirmInput(event.target.value)}
            disabled={resetting}
            autoComplete="off"
            placeholder={confirmText}
          />
        </div>
        {error ? <InlineError>{error}</InlineError> : null}
      </div>

      <DialogFooter sticky>
        <Button variant="outline" onClick={onClose} disabled={resetting}>
          Cancel
        </Button>
        <Button variant="destructive" onClick={() => void reset()} disabled={!canReset}>
          {resetting ? "Resetting…" : `Reset semester ${term}`}
        </Button>
      </DialogFooter>
    </>
  );
}
