"use client";

import { memo, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { EmptyState } from "@/components/kit/empty-state";
import { Panel } from "@/components/kit/panel";
import { Button } from "@/components/ui/button";
import type { MeetingSummary } from "@/src/lib/meetings/types";
import { formatDuration, pacificTimeLabel } from "@/src/lib/meetings/client/time";
import { FoldList } from "../fold-list";
import { HEADER_HIDDEN_WHEN_STACKED } from "./board-columns";
import { pastDayLabel } from "./day-label";
import { LIST_BODY, ROW_CONTROL, ROW_INSET, ROW_LIST } from "./meeting-row-parts";
import { AccessTag, NotesTag } from "./meeting-rows";

/** Past shows the most recent few; older ones open in steps so the panel never becomes one long list. */
const PAST_PREVIEW = 5;
const PAST_STEP = 10;

/**
 * Recent meetings, newest first; each row opens its notes. Lines: title, then when, how long and
 * how many came, then the notes and access state when there is any.
 */
export const PastPanel = memo(function PastPanel({ meetings, todayKey }: { meetings: MeetingSummary[]; todayKey: string }) {
  const [shown, setShown] = useState(PAST_PREVIEW);
  const visible = useMemo(() => meetings.slice(0, shown), [meetings, shown]);
  const hidden = Math.max(0, meetings.length - shown);
  const paging = hidden > 0 || shown > PAST_PREVIEW;

  return (
    <Panel
      id="meetings-past"
      title="Past"
      titleAs="h2"
      count={meetings.length}
      padding="none"
      className={HEADER_HIDDEN_WHEN_STACKED}
      bodyClassName={LIST_BODY}
      footer={
        paging ? (
          <>
            {hidden > 0 ? (
              <Button size="sm" variant="outline" onClick={() => setShown((n) => n + PAST_STEP)} className={ROW_CONTROL}>
                Show {Math.min(hidden, PAST_STEP)} older
              </Button>
            ) : null}
            {shown > PAST_PREVIEW ? (
              <Button size="sm" variant="ghost" onClick={() => setShown(PAST_PREVIEW)} className={ROW_CONTROL}>
                Show fewer
              </Button>
            ) : null}
          </>
        ) : null
      }
    >
      {meetings.length === 0 ? (
        <EmptyState size="inline" title="No past meetings yet." className={ROW_INSET} />
      ) : (
        <FoldList items={visible} keyOf={(meeting) => meeting.id} cascade className={ROW_LIST} rowClassName="py-1">
          {(meeting) => {
            const tagged = meeting.notesStatus !== "NONE" || meeting.access !== "OPEN";
            return (
              <Link
                href={`/meetings/${encodeURIComponent(meeting.id)}` as never}
                className="-mx-2 flex items-center gap-3 rounded-md px-2 py-2 transition-colors hover:bg-well focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              >
                <div className="min-w-0 flex-1 leading-5">
                  <p className="truncate text-sm font-medium text-foreground">
                    <span className="sr-only">Notes for </span>
                    {meeting.title}
                  </p>
                  <p className="truncate text-[13px] text-muted-foreground">
                    {pastDayLabel(meeting.startsAt, todayKey)}, {pacificTimeLabel(meeting.startsAt)} · {formatDuration(meeting.durationMinutes)} ·{" "}
                    {meeting.participantCount} attended
                  </p>
                  {tagged ? (
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-3">
                      <NotesTag status={meeting.notesStatus} />
                      <AccessTag meeting={meeting} />
                    </div>
                  ) : null}
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              </Link>
            );
          }}
        </FoldList>
      )}
    </Panel>
  );
});
