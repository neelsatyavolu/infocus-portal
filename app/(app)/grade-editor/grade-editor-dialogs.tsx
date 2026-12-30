"use client";

import { KeyValueList } from "@/components/kit/key-value";
import { SaveState, StatusTag, type SaveStateValue } from "@/components/kit/status-tag";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { MAX_FEEDBACK_LENGTH, MAX_NOTES_LENGTH, type GradeRow, type TotalsRow } from "./grade-editor-types";
import {
  formatHistoryTimestamp,
  formatLongDate,
  historyEventLabel,
  personLabel,
  rowLabel
} from "./grade-editor-utils";
import { LimitedTextarea, TextCounter } from "./limited-textarea";
import { cycleNumberInSemester } from "@/src/lib/package-grades";

/** Dialogs of the Grade Editor. Loaded on demand (next/dynamic) the first time one opens. */

function closeOnDismiss(onClose: () => void) {
  return (isOpen: boolean) => {
    if (!isOpen) onClose();
  };
}

export function FeedbackDialog({
  open,
  row,
  cycleNumber,
  saveState,
  onChange,
  onClose
}: {
  open: boolean;
  row: GradeRow;
  cycleNumber: number;
  saveState: SaveStateValue;
  onChange: (feedback: string) => void;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={closeOnDismiss(onClose)}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Edit feedback</DialogTitle>
          <DialogDescription>{`${rowLabel(row)} · Cycle ${cycleNumberInSemester(cycleNumber)}`}</DialogDescription>
        </DialogHeader>
        <LimitedTextarea
          value={row.feedback}
          onChange={onChange}
          maxLength={MAX_FEEDBACK_LENGTH}
          placeholder="Feedback for this user in this cycle..."
          label={`Feedback for ${rowLabel(row)}`}
          describedBy="grade-feedback-count"
          autoFocus
        />
        <DialogFooter className="items-center sm:justify-between">
          <span className="flex items-center gap-3">
            <SaveState state={saveState} errorLabel="Not saved" />
            <TextCounter id="grade-feedback-count" length={row.feedback.length} max={MAX_FEEDBACK_LENGTH} />
          </span>
          <Button type="button" variant="outline" onClick={onClose}>
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function PublishHistoryDialog({
  open,
  row,
  cycleNumber,
  onClose
}: {
  open: boolean;
  row: GradeRow;
  cycleNumber: number;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={closeOnDismiss(onClose)}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Publish history</DialogTitle>
          <DialogDescription>{`${rowLabel(row)} · Cycle ${cycleNumberInSemester(cycleNumber)}`}</DialogDescription>
        </DialogHeader>
        {row.publicationHistory.length > 0 ? (
          <ul className="divide-y divide-border rounded-lg bg-well px-4">
            {row.publicationHistory.map((event, index) => (
              <li key={`${event.eventType}-${event.occurredAt ?? index}`} className="flex min-h-12 items-center justify-between gap-3 py-2">
                <StatusTag tone={event.eventType === "PUBLISHED" ? "success" : "warning"}>
                  {historyEventLabel(event.eventType)}
                </StatusTag>
                <span className="text-[13px] text-muted-foreground">
                  {formatHistoryTimestamp(event.occurredAt)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">No publish history recorded yet.</p>
        )}
      </DialogContent>
    </Dialog>
  );
}

/**
 * Extension days for one row. Nothing opens this today (it was unreachable before the redesign
 * too); kept so it can be wired from the row once that is approved.
 */
export function ExtensionExceptionDialog({
  open,
  row,
  cycleNumber,
  finalCutDate,
  onClose
}: {
  open: boolean;
  row: GradeRow;
  cycleNumber: number;
  finalCutDate: string | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={closeOnDismiss(onClose)}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Extension exception</DialogTitle>
          <DialogDescription>{`${rowLabel(row)} · Cycle ${cycleNumberInSemester(cycleNumber)}`}</DialogDescription>
        </DialogHeader>
        <KeyValueList
          columns={2}
          labelWidth="7rem"
          items={[
            { label: "Final Cut", value: formatLongDate(finalCutDate) },
            { label: "Turned in", value: formatLongDate(row.turnedInDate) },
            { label: "Late days", value: row.extensionDetails.calculatedDays, mono: true },
            { label: "Exempt", value: row.extensionDetails.exempt ? "Yes" : "No" }
          ]}
        />
      </DialogContent>
    </Dialog>
  );
}

export function TotalNotesDialog({
  open,
  row,
  notes,
  saveState,
  onChange,
  onClose
}: {
  open: boolean;
  row: TotalsRow;
  notes: string;
  saveState: SaveStateValue;
  onChange: (notes: string) => void;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={closeOnDismiss(onClose)}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Total grade notes</DialogTitle>
          <DialogDescription>{personLabel(row)}</DialogDescription>
        </DialogHeader>
        <LimitedTextarea
          value={notes}
          onChange={onChange}
          maxLength={MAX_NOTES_LENGTH}
          placeholder="Notes for this reporter's total grade..."
          label={`Notes for ${personLabel(row)}`}
          describedBy="grade-notes-count"
          autoFocus
        />
        <DialogFooter className="items-center sm:justify-between">
          <span className="flex items-center gap-3">
            <SaveState state={saveState} idleLabel="Saves automatically" errorLabel="Not saved" />
            <TextCounter id="grade-notes-count" length={notes.length} max={MAX_NOTES_LENGTH} />
          </span>
          <Button type="button" variant="outline" onClick={onClose}>
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
