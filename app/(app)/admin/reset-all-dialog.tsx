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
  FULL_RESET_CATEGORIES,
  FULL_RESET_CATEGORY_INFO,
  FULL_RESET_CONFIRM,
  FULL_RESET_IMPLIES,
  FULL_RESET_KEPT,
  FULL_RESET_UNITS,
  type FullResetCategory,
  type FullResetCounts,
  type FullResetPreview,
  withImpliedCategories
} from "@/src/lib/full-reset";

function countLabel(category: FullResetCategory, count: number) {
  const [one, many] = FULL_RESET_UNITS[category];
  return `${count} ${count === 1 ? one : many}`;
}

/** The category that forces `category` on, when it is picked. */
function impliedBy(category: FullResetCategory, picked: ReadonlySet<FullResetCategory>) {
  return FULL_RESET_CATEGORIES.find((other) => FULL_RESET_IMPLIES[other] === category && picked.has(other)) ?? null;
}

/** Loads the per-category counts; the body mounts each time the dialog opens, so they are fresh. */
function usePreview() {
  const [state, setState] = useState<{
    preview: FullResetPreview | null;
    error: string | null;
  }>({ preview: null, error: null });
  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/reset-all", { cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json().catch(() => null);
        if (cancelled) return;
        setState(
          response.ok
            ? { preview: payload.data as FullResetPreview, error: null }
            : {
                preview: null,
                error: payload?.error?.message ?? "Couldn't count what Reset all removes."
              }
        );
      })
      .catch(() => {
        if (!cancelled)
          setState({
            preview: null,
            error: "Couldn't count what Reset all removes. Check your connection."
          });
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return state;
}

function DeleteRow({
  category,
  checked,
  lockedBy,
  count,
  disabled,
  onChange
}: {
  category: FullResetCategory;
  checked: boolean;
  lockedBy: FullResetCategory | null;
  count: number | null;
  disabled: boolean;
  onChange: (checked: boolean) => void;
}) {
  const info = FULL_RESET_CATEGORY_INFO[category];
  const id = `reset-all-${category}`;
  return (
    <li className="flex gap-3 py-3">
      <Checkbox
        id={id}
        checked={checked}
        disabled={disabled || Boolean(lockedBy)}
        onCheckedChange={onChange}
        className="mt-px self-start"
      />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <label htmlFor={id} className="text-sm font-medium text-foreground">
            {info.label}
          </label>
          <span className="text-[13px] text-muted-foreground">{count === null ? "…" : countLabel(category, count)}</span>
        </div>
        <p className="text-[13px] leading-snug text-muted-foreground">
          {info.detail}
          {lockedBy ? ` Goes with ${FULL_RESET_CATEGORY_INFO[lockedBy].label.toLowerCase()}.` : null}
        </p>
      </div>
    </li>
  );
}

/** Admin → Danger zone → Reset all: pick what to wipe at the end of the year, see what stays, confirm. */
export function ResetAllDialog({
  open,
  onOpenChange,
  onReset
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onReset: () => Promise<void>;
}) {
  const [resetting, setResetting] = useState(false);
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && resetting) return;
        onOpenChange(next);
      }}
    >
      <DialogContent className="md:max-w-2xl">
        {/* Mounted per opening, so the picks, the typed confirmation and the counts start fresh. */}
        {open ? (
          <ResetAllBody resetting={resetting} setResetting={setResetting} onClose={() => onOpenChange(false)} onReset={onReset} />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function ResetAllBody({
  resetting,
  setResetting,
  onClose,
  onReset
}: {
  resetting: boolean;
  setResetting: (resetting: boolean) => void;
  onClose: () => void;
  onReset: () => Promise<void>;
}) {
  const [picked, setPicked] = useState<ReadonlySet<FullResetCategory>>(() => new Set(FULL_RESET_CATEGORIES));
  const [confirmInput, setConfirmInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { preview, error: previewError } = usePreview();

  const effective = new Set(withImpliedCategories([...picked]));

  function toggle(category: FullResetCategory, checked: boolean) {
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
      const response = await fetch("/api/admin/reset-all", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          confirm: FULL_RESET_CONFIRM,
          categories: [...effective]
        })
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        setError(payload?.error?.message ?? "Reset all failed. Nothing was deleted.");
        return;
      }
      const done = payload.data as FullResetCounts;
      const parts = FULL_RESET_CATEGORIES.filter((category) => effective.has(category) && done[category] > 0).map((category) =>
        countLabel(category, done[category])
      );
      toast.success(
        parts.length ? `Reset all done. Removed ${parts.join(", ")}.` : "Reset all done. There was nothing to remove."
      );
      onClose();
      await onReset();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Reset all failed.");
    } finally {
      setResetting(false);
    }
  }

  const blocked = preview?.blockedReason ?? null;
  const canReset = Boolean(preview) && !blocked && effective.size > 0 && confirmInput === FULL_RESET_CONFIRM && !resetting;

  return (
    <>
      <DialogHeader>
        <DialogTitle>Reset all</DialogTitle>
        <DialogDescription>
          The end-of-year wipe. Uncheck anything you want to keep. Videos go to Recently deleted and leave InFocus Drive after 7
          days; everything else is deleted now and can&apos;t be undone.
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-5">
        {blocked ? <InlineError>{blocked}</InlineError> : null}
        {previewError ? <InlineError>{previewError}</InlineError> : null}

        <section aria-labelledby="reset-all-lost">
          <h3 id="reset-all-lost" className="text-sm font-semibold text-danger">
            Deleted
          </h3>
          <ul className="divide-y divide-border">
            {FULL_RESET_CATEGORIES.map((category) => {
              const lockedBy = impliedBy(category, picked);
              return (
                <DeleteRow
                  key={category}
                  category={category}
                  checked={effective.has(category)}
                  lockedBy={lockedBy}
                  count={preview ? preview.counts[category] : null}
                  disabled={resetting}
                  onChange={(checked) => toggle(category, checked)}
                />
              );
            })}
          </ul>
          {preview && effective.has("packages") ? (
            <p className="mt-1 text-[13px] leading-snug text-muted-foreground">
              {preview.videos} {preview.videos === 1 ? "video" : "videos"} to Recently deleted
            </p>
          ) : null}
        </section>

        <section aria-labelledby="reset-all-kept">
          <h3 id="reset-all-kept" className="text-sm font-semibold text-foreground">
            Stays
          </h3>
          {preview ? (
            <p className="mt-0.5 text-[13px] leading-snug text-muted-foreground">
              {preview.staffKept} staff {preview.staffKept === 1 ? "account" : "accounts"} · {preview.queueKept} unaired queue{" "}
              {preview.queueKept === 1 ? "package" : "packages"} · {preview.applicantsKept} open-round{" "}
              {preview.applicantsKept === 1 ? "applicant" : "applicants"}
            </p>
          ) : null}
          <ul className="mt-2 space-y-1.5">
            {FULL_RESET_KEPT.map((item) => (
              <li key={item} className="flex gap-2 text-[13px] leading-snug text-muted-foreground">
                <Check aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-accent" />
                {item}
              </li>
            ))}
          </ul>
        </section>

        <div className="space-y-2">
          <label htmlFor="reset-all-confirm" className="text-sm text-foreground">
            Type <span className="font-mono font-semibold">{FULL_RESET_CONFIRM}</span> to enable the button.
          </label>
          <Input
            id="reset-all-confirm"
            value={confirmInput}
            onChange={(event) => setConfirmInput(event.target.value)}
            disabled={resetting}
            autoComplete="off"
            placeholder={FULL_RESET_CONFIRM}
          />
        </div>
        {error ? <InlineError>{error}</InlineError> : null}
      </div>

      <DialogFooter sticky>
        <Button variant="outline" onClick={onClose} disabled={resetting}>
          Cancel
        </Button>
        <Button variant="destructive" onClick={() => void reset()} disabled={!canReset}>
          {resetting ? "Resetting…" : `Reset ${effective.size} of ${FULL_RESET_CATEGORIES.length}`}
        </Button>
      </DialogFooter>
    </>
  );
}
