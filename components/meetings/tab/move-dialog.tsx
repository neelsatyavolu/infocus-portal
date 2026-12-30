"use client";

import { pointerSafeAutoFocus } from "@/components/meetings/focus-modality";
import { useState } from "react";
import { LensSpinner } from "@/components/kit/lens-ring";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { MeetingSummary } from "@/src/lib/meetings/types";
import { errorMessage, meetingsApi } from "@/src/lib/meetings/client/api";
import { useLast } from "../fold-list";
import { isoToPacificWallTime, pacificWallTimeToIso } from "@/src/lib/meetings/client/time";

export function MoveDialog({
  meeting,
  onOpenChange,
  onMoved
}: {
  meeting: MeetingSummary | null;
  onOpenChange: (open: boolean) => void;
  onMoved: () => void;
}) {
  const [when, setWhen] = useState("");
  const [saving, setSaving] = useState(false);

  const shown = useLast(meeting);
  const [prevMeeting, setPrevMeeting] = useState<MeetingSummary | null>(null);
  if (meeting !== prevMeeting) {
    setPrevMeeting(meeting);
    if (meeting) setWhen(isoToPacificWallTime(meeting.startsAt));
  }

  async function save() {
    if (!meeting) return;
    const startsAt = pacificWallTimeToIso(when);
    if (!startsAt) {
      toast.error("Pick a date and time.");
      return;
    }
    setSaving(true);
    try {
      await meetingsApi.patch(meeting.id, { startsAt });
      toast.success("Meeting moved.");
      onOpenChange(false);
      onMoved();
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't move the meeting."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={meeting !== null} onOpenChange={onOpenChange}>
      <DialogContent onOpenAutoFocus={pointerSafeAutoFocus} className="outline-none max-w-sm [&>*]:min-w-0">
        <DialogHeader>
          <DialogTitle>Move meeting</DialogTitle>
          <DialogDescription>{shown?.title}. Times are Pacific.</DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="move-when">New date and time</Label>
          <Input id="move-when" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={() => void save()} disabled={saving}>
            {saving ? <LensSpinner className="" aria-hidden /> : null}
            Move
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
