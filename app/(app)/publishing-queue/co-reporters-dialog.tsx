"use client";

import { type FormEvent, useEffect, useState } from "react";
import { PeoplePicker } from "@/components/meetings/people-picker";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { focusRowMenu } from "./queue-package-row";
import type { QueueRow } from "./queue-types";
import { queueRowTitle } from "./queue-view-model";

export type CoReportersTarget = { row: QueueRow; returnFocusId?: string };

/**
 * Website co-reporters: people who worked on a package but aren't on its Package Cycle roster.
 * They go on its infocusnews.tv byline only. Producers pick them from the Portal's registered people, so the byline
 * gets each person's full name. Save closes the dialog once the names are saved.
 */
export function CoReportersDialog({
  open,
  target,
  onSave,
  onClose
}: {
  open: boolean;
  target: CoReportersTarget | null;
  onSave: (rowId: string, names: string[]) => Promise<boolean>;
  onClose: () => void;
}) {
  const [names, setNames] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [wasOpen, setWasOpen] = useState(open);
  const { people, error } = useWriterCandidates(open ? target?.row.id ?? null : null);
  // Each opening starts from the saved names (state adjusted during render, not in an effect).
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setNames(target?.row.extraWriters ?? []);
  }

  const row = target?.row;
  const memberNames = (row?.members ?? []).filter((name): name is string => Boolean(name));
  const members = memberNames.join(", ");
  // Names saved before the picker (typed by hand) stay listed, so they can be removed.
  const saved = row?.extraWriters ?? [];
  const choices = people
    ? [...people, ...saved.filter((name) => !people.includes(name))].map((name) => ({ id: name, name }))
    : null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!row || saving) return;
    setSaving(true);
    const saved = await onSave(row.id, names);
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
            <DialogTitle>Website co-reporters</DialogTitle>
            <DialogDescription>
              {`Credited on the infocusnews.tv story for “${row ? queueRowTitle(row) : ""}”, after ${
                members ? members : "the package members"
              }. They aren't added to the package roster. A story that's already posted keeps its byline.`}
            </DialogDescription>
          </DialogHeader>
          <PeoplePicker
            people={choices}
            error={error}
            selected={names}
            onChange={setNames}
            excludeIds={memberNames}
            noun="people"
          />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Everyone registered in the Portal, by full name; loaded the first time the dialog opens (the list is the same for every row). */
function useWriterCandidates(rowId: string | null) {
  const [people, setPeople] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!rowId || people) return;
    let cancelled = false;
    fetch(`/api/package-cycle/queue/${rowId}/writers`)
      .then(async (response) => {
        const payload = (await response.json().catch(() => null)) as { data?: { people?: string[] } } | null;
        if (!response.ok || !payload?.data?.people) throw new Error("Couldn't load people.");
        if (!cancelled) setPeople(payload.data.people);
      })
      .catch((err: unknown) => !cancelled && setError(err instanceof Error ? err.message : "Couldn't load people."));
    return () => {
      cancelled = true;
    };
  }, [rowId, people]);
  return { people, error };
}
