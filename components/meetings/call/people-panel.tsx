"use client";

import { useState, type ReactNode } from "react";
import { Hand, MicOff } from "lucide-react";
import { toast } from "sonner";
import { CountBadge } from "@/components/kit/status-tag";
import { Button } from "@/components/ui/button";
import type { MeetingClientMessage, MeetingParticipantView, MeetingWaitingView } from "@/src/lib/meetings/protocol";
import { meetingsApi } from "@/src/lib/meetings/client/api";
import { cn } from "@/src/lib/utils";
import { Reveal } from "@/components/kit/motion";
import { ConfirmDialog } from "../confirm-dialog";
import { FoldList, useLast } from "../fold-list";
import { admitAll, admitOne, denyOne, hostAct } from "./host-actions";
import { PeopleRow, WaitingRow, type RowSize } from "./people-row";
import { SidePanel } from "./side-panel";

/** A list with a header: label and count, and at most one action for that list. */
function PeopleSection<T extends { uid: string }>({
  label,
  count,
  tone = "neutral",
  action,
  touch,
  people,
  children
}: {
  label: string;
  count: number;
  tone?: "neutral" | "brand";
  action?: ReactNode;
  touch: boolean;
  people: readonly T[];
  children: (person: T) => ReactNode;
}) {
  return (
    <section aria-label={label} className="pb-4">
      <div className={cn("flex items-center justify-between gap-2 pl-4 pr-2", touch ? "min-h-11" : "min-h-control")}>
        <h3 className="flex items-center gap-2 text-[13px] font-medium text-muted-foreground">
          {label}
          <CountBadge count={count} tone={tone} showZero />
        </h3>
        {action}
      </div>
      <FoldList items={people} keyOf={(person) => person.uid}>
        {children}
      </FoldList>
    </section>
  );
}

export function PeoplePanel({
  meetingId,
  selfUid,
  isHost,
  participants,
  hands,
  waiting,
  send,
  onClose,
  mobile
}: {
  meetingId: string;
  selfUid: string | null;
  isHost: boolean;
  participants: MeetingParticipantView[];
  /** uid → raised-hand queue position. */
  hands: Readonly<Record<string, number>>;
  waiting: readonly MeetingWaitingView[];
  send: (message: MeetingClientMessage) => boolean;
  onClose: () => void;
  mobile: boolean;
}) {
  const [removing, setRemoving] = useState<MeetingParticipantView | null>(null);
  const removingShown = useLast(removing);
  const people = participants.filter((p) => !p.isScribe);
  // Each person appears in one list: raised hands (in queue order), then everyone else.
  const raised = people.filter((p) => hands[p.uid]).sort((a, b) => hands[a.uid] - hands[b.uid]);
  const others = people.filter((p) => !hands[p.uid]);
  const size: RowSize = mobile ? "touch" : "md";
  // One control height per panel: 44px on phones (as the waiting rows), small on desktop.
  const action = mobile ? "h-11" : undefined;

  const hostSend = (message: MeetingClientMessage, done: string) => {
    if (send(message)) toast.success(done);
    else toast.error("You're offline. Try again in a moment.");
  };

  const row = (p: MeetingParticipantView, handColumns: boolean) => (
    <PeopleRow
      person={p}
      isSelf={p.uid === selfUid}
      isHost={isHost}
      handPosition={hands[p.uid]}
      handColumns={handColumns}
      hostSend={hostSend}
      onRemove={() => setRemoving(p)}
      size={size}
    />
  );

  return (
    <SidePanel title={`People (${people.length})`} onClose={onClose} mobile={mobile}>
      <Reveal open={isHost && waiting.length > 0}>
        <PeopleSection
          label="Waiting to join"
          count={waiting.length}
          tone="brand"
          people={waiting}
          touch={mobile}
          action={
            waiting.length > 1 ? (
              <Button size="sm" className={action} onClick={() => void admitAll(meetingId)}>
                Admit all
              </Button>
            ) : null
          }
        >
          {(w) => (
            <WaitingRow
              person={w}
              single={waiting.length === 1}
              size={size}
              onDeny={() => void denyOne(meetingId, w.uid, w.name)}
              // Admit can be pressed again for someone still in the lobby: it re-sends the "come in".
              onAdmit={() => void admitOne(meetingId, w.uid, w.name)}
            />
          )}
        </PeopleSection>
      </Reveal>

      <Reveal open={raised.length > 0}>
        <PeopleSection
          label="Raised hands"
          count={raised.length}
          people={raised}
          touch={mobile}
          action={
            isHost ? (
              <Button size="sm" variant="outline" className={action} onClick={() => hostSend({ t: "lowerAllHands" }, "Lowered all hands.")}>
                <Hand aria-hidden /> Lower all
              </Button>
            ) : null
          }
        >
          {(p) => row(p, true)}
        </PeopleSection>
      </Reveal>

      <PeopleSection
        label="In the call"
        count={others.length}
        people={others}
        touch={mobile}
        action={
          isHost ? (
            <Button size="sm" variant="outline" className={action} onClick={() => hostSend({ t: "muteAll" }, "Muted everyone.")}>
              <MicOff aria-hidden /> Mute all
            </Button>
          ) : null
        }
      >
        {(p) => row(p, false)}
      </PeopleSection>

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={`Remove ${removingShown?.name ?? ""}?`}
        description="They leave the call right away and can't rejoin. The meeting key changes for everyone."
        confirmLabel="Remove"
        onConfirm={() =>
          removing ? hostAct(meetingsApi.participant(meetingId, removing.uid, "remove"), `Removed ${removing.name}.`) : undefined
        }
      />
    </SidePanel>
  );
}
