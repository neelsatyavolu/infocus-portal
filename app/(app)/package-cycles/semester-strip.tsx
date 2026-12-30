"use client";

import { useState, type FormEvent } from "react";
import { Check, Save } from "lucide-react";
import { ActionBar } from "@/components/kit/action-bar";
import { InlineError } from "@/components/kit/alert";
import { fieldLabelClass } from "@/components/kit/field";
import { RevealValue } from "@/components/kit/motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { CycleCounts } from "@/src/lib/cycle-counts";
import { cn } from "@/src/lib/utils";
import { MAX_CYCLES, MIN_CYCLES, clampCycleCount, errorMessage, parseCycleCount, pluralCycles } from "./cycle-dates-utils";
import { postData } from "./post-data";

const SEMESTER_KEYS = ["semester1", "semester2"] as const;
type CountsText = Record<(typeof SEMESTER_KEYS)[number], string>;

function countsText(counts: CycleCounts): CountsText {
  return { semester1: String(counts.semester1), semester2: String(counts.semester2) };
}

/** Both counts typed in the fields, or null while either is empty. */
function draftCounts(text: CountsText): CycleCounts | null {
  const semester1 = parseCycleCount(text.semester1);
  const semester2 = parseCycleCount(text.semester2);
  return semester1 === null || semester2 === null ? null : { semester1, semester2 };
}

/**
 * Edit mode, executive producers and up: how many cycles each semester has (1–3). The fields
 * clamp as you type, and the form skips browser validation so Enter always saves the clamped
 * values. The reload after a save is the page's job (`onSaved`); its errors show there. It lays
 * out by its own width (`@container/strip`): one row across the page, stacked in the wide-screen
 * side rail and on phones.
 */
export function SemesterStrip({
  savedCounts,
  onSaved
}: {
  savedCounts: CycleCounts;
  onSaved: (counts: CycleCounts) => Promise<void>;
}) {
  const [text, setText] = useState(() => countsText(savedCounts));
  const [synced, setSynced] = useState(savedCounts);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  // New saved counts (after a save or a refresh) reset the fields.
  if (synced.semester1 !== savedCounts.semester1 || synced.semester2 !== savedCounts.semester2) {
    setSynced(savedCounts);
    setText(countsText(savedCounts));
  }

  const draft = draftCounts(text);
  const dirty =
    draft !== null && (draft.semester1 !== savedCounts.semester1 || draft.semester2 !== savedCounts.semester2);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draft === null || !dirty) {
      setText(countsText(draft ?? savedCounts));
      return;
    }
    setSaving(true);
    setError(null);
    setSavedMessage(null);
    try {
      const result = await postData<{ cycleCounts: CycleCounts }>(
        "/api/platform/program-settings",
        { cycleCounts: draft },
        "Failed to update the cycle counts."
      );
      const counts = result.cycleCounts;
      setSavedMessage(`Semester 1 now has ${pluralCycles(counts.semester1)}, semester 2 ${pluralCycles(counts.semester2)}.`);
      await onSaved(counts);
    } catch (saveError) {
      setError(errorMessage(saveError, "Failed to update the cycle counts."));
      setText(countsText(savedCounts));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      noValidate
      aria-labelledby="cycles-per-semester-label"
      onSubmit={(event) => void submit(event)}
      className="@container/strip rounded-xl bg-card p-4 md:px-6 md:py-5"
    >
      <p id="cycles-per-semester-label" className={cn(fieldLabelClass, "mb-2")}>
        Cycles per semester
      </p>
      <div className="flex flex-col gap-3 @min-[36rem]/strip:flex-row @min-[36rem]/strip:items-center @min-[36rem]/strip:gap-5">
        <p
          id="cycles-per-semester-hint"
          className="min-w-0 text-[13px] leading-snug text-muted-foreground @min-[36rem]/strip:order-last"
        >
          Sets how many cycles each semester shows across the Portal. Semester 2&apos;s turn on when semester 1 is reset (Admin → Danger zone); its dates can be set here before then. Lowering a count hides cycles but keeps their dates.
        </p>
        <ActionBar size="touch" className="shrink-0 flex-nowrap @max-[36rem]/strip:w-full">
          {SEMESTER_KEYS.map((key, index) => (
            <label key={key} className="inline-flex items-center gap-2 text-sm text-muted-foreground">
              <span>S{index + 1}</span>
              <Input
                type="number"
                inputMode="numeric"
                min={MIN_CYCLES}
                max={MAX_CYCLES}
                value={text[key]}
                aria-label={`Semester ${index + 1} cycles`}
                onChange={(event) => {
                  const value = event.target.value;
                  setText((current) => ({
                    ...current,
                    [key]: value.trim() === "" ? "" : String(clampCycleCount(Number(value)))
                  }));
                  setSavedMessage(null);
                }}
                onBlur={() => setText(countsText(draft ?? savedCounts))}
                aria-describedby="cycles-per-semester-hint"
                className="w-14 tabular-nums sm:w-16"
              />
            </label>
          ))}
          <Button type="submit" variant="outline" disabled={!dirty || saving} className="@max-[36rem]/strip:ml-auto">
            <Save aria-hidden />
            {saving ? "Saving…" : "Save counts"}
          </Button>
        </ActionBar>
      </div>
      <RevealValue value={error} className="pt-2">
        {(message) => <InlineError>Couldn&apos;t update the cycle counts. {message}</InlineError>}
      </RevealValue>
      <RevealValue value={!error && !dirty && savedMessage} className="pt-2">
        {(message) => (
          <p role="status" className="flex items-center gap-1.5 text-[13px] leading-snug text-muted-foreground">
            <Check aria-hidden className="h-3.5 w-3.5 shrink-0 text-accent" />
            {message}
          </p>
        )}
      </RevealValue>
    </form>
  );
}
