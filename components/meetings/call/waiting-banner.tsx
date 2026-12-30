"use client";

import { CountBadge } from "@/components/kit/status-tag";
import { Button } from "@/components/ui/button";
import type { MeetingWaitingView } from "@/src/lib/meetings/protocol";
import { cn } from "@/src/lib/utils";
import { Avatar } from "./avatar";
import { admitAll, admitOne, denyOne } from "./host-actions";

/**
 * Hosts only, while People is closed: someone is waiting to be let in. One person gets
 * Deny / Admit; several get View (opens People) / Admit all. Same calls and toasts as the People
 * panel. Admit stays clickable after a press: pressing it again re-sends the "come in".
 * CallNotice animates it in and out.
 */
export function WaitingBanner({
  meetingId,
  waiting,
  mobile,
  onView,
  className
}: {
  meetingId: string;
  waiting: readonly MeetingWaitingView[];
  mobile: boolean;
  onView: () => void;
  className?: string;
}) {
  const control = mobile ? "h-11" : undefined;
  const one = waiting.length === 1 ? waiting[0] : null;
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex min-h-12 shrink-0 items-center gap-3 rounded-xl bg-card py-2 pl-3 pr-2",
        className
      )}
    >
      {one ? <Avatar name={one.name} size="sm" /> : <CountBadge count={waiting.length} tone="brand" />}
      <p className="min-w-0 flex-1 text-sm text-foreground sm:truncate">
        {one ? (
          <>
            {/* Two lines on a narrow phone, so neither the name nor the request is cut. */}
            <span className="break-words font-medium max-sm:block">{one.name}</span>{" "}
            <span className="max-sm:block max-sm:text-[13px] max-sm:text-muted-foreground">wants to join</span>
          </>
        ) : (
          `${waiting.length} people want to join`
        )}
      </p>
      <span className="flex shrink-0 items-center gap-1.5">
        {one ? (
          <>
            <Button size="sm" variant="ghost" className={control} onClick={() => void denyOne(meetingId, one.uid, one.name)}>
              Deny
            </Button>
            <Button size="sm" className={control} onClick={() => void admitOne(meetingId, one.uid, one.name)}>
              Admit
            </Button>
          </>
        ) : (
          <>
            <Button size="sm" variant="outline" className={control} onClick={onView}>
              View
            </Button>
            <Button size="sm" className={control} onClick={() => void admitAll(meetingId)}>
              Admit all
            </Button>
          </>
        )}
      </span>
    </div>
  );
}
