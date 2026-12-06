"use client";

import { type FormEvent, useState } from "react";
import { Field } from "@/components/kit/field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { TOSS_EXAMPLE, TOSS_MAX_LENGTH, tossError } from "@/src/lib/package-toss";
import { focusRowMenu } from "./queue-package-row";
import type { QueueRow } from "./queue-types";
import { queueRowTitle } from "./queue-view-model";

/** A custom package's toss, or a show's own toss (set even with nothing queued). */
export type TossTarget =
  | { kind: "package"; row: QueueRow; returnFocusId?: string }
  | { kind: "show"; date: string; dateLabel: string; toss: string; returnFocusId?: undefined };

function targetToss(target: TossTarget) {
  return target.kind === "package" ? (target.row.toss ?? "") : target.toss;
}

function targetDescription(target: TossTarget | null) {
  if (target?.kind === "show") {
    return `What the anchors read on ${target.dateLabel}. It goes first in the show's package section on the teleprompter, before any queued package's toss.`;
  }
  const title = target ? queueRowTitle(target.row) : "";
  return `What the anchors read before “${title}”. It goes on the show's teleprompter and becomes the YouTube description when the upload starts.`;
}

/**
 * Toss for a custom (uploaded) package, which has no Final Cut tab, or for a show itself.
 * It goes on the show's teleprompter. Blank clears it.
 */
export function TossDialog({
  open,
  target,
  onSave,
  onClose
}: {
  open: boolean;
  target: TossTarget | null;
  onSave: (target: TossTarget, toss: string) => Promise<boolean>;
  onClose: () => void;
}) {
  const [toss, setToss] = useState("");
  const [saving, setSaving] = useState(false);
  const [wasOpen, setWasOpen] = useState(open);
  // Each opening starts from the saved toss (state adjusted during render, not in an effect).
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setToss(target ? targetToss(target) : "");
  }

  const problem = toss.trim() ? tossError(toss) : null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!target || saving || problem) return;
    setSaving(true);
    const saved = await onSave(target, toss);
    setSaving(false);
    if (saved) onClose();
  }

  return (
    <Dialog open={open && target !== null} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        className="max-w-md"
        onCloseAutoFocus={(event) => {
          if (focusRowMenu(target?.returnFocusId)) event.preventDefault();
        }}
      >
        <form onSubmit={submit} className="contents">
          <DialogHeader>
            <DialogTitle>Toss</DialogTitle>
            <DialogDescription>{targetDescription(target)}</DialogDescription>
          </DialogHeader>
          <Field
            label="Toss"
            htmlFor="custom-package-toss"
            hint={`${toss.trim().length}/${TOSS_MAX_LENGTH} characters. Leave it blank to clear it.`}
            error={problem}
          >
            <Textarea
              id="custom-package-toss"
              autoFocus
              rows={5}
              aria-invalid={problem ? true : undefined}
              aria-describedby="custom-package-toss-hint"
              placeholder={TOSS_EXAMPLE}
              value={toss}
              onChange={(event) => setToss(event.target.value)}
            />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving || Boolean(problem)}>
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
