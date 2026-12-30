"use client";

import { Sheet } from "@/components/kit/sheet";
import { InvitesPanel } from "./invites-panel";

/**
 * The Calendar invites sheet (opened from the InFocus Producer Meeting card). The panel mounts
 * only while the sheet is open, so the invite list is fetched fresh on each open and never on a
 * plain visit.
 */
export function CalendarInvitesSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Calendar invites"
      description="Every scheduled meeting sends these people a Google Calendar invite, and moves and cancellations update it. Private meetings only go to linked people."
      width="lg"
    >
      <InvitesPanel />
    </Sheet>
  );
}
