"use client";

import { memo } from "react";
import { Panel } from "@/components/kit/panel";
import { StatusTag } from "@/components/kit/status-tag";
import type { MeetingSummary } from "@/src/lib/meetings/types";
import { formatDuration, pacificTimeLabel } from "@/src/lib/meetings/client/time";
import { FoldList } from "../fold-list";
import { MeetingRowActions } from "./meeting-row-actions";
import { LIST_BODY, MEETING_ROW_GRID, ROW_LIST, RowLead, RowTitle, durationAndCreator } from "./meeting-row-parts";
import { LiveTag } from "./meeting-rows";

/**
 * "Join now": every meeting you can join right now, at the top in every layout. Live meetings,
 * plus scheduled ones inside their 5-minute early window ("Starting"). Rows use the Upcoming
 * grid: the state over the start time, then the title, then the actions. The first Join is
 * the page's one primary.
 */
export const NowPanel = memo(function NowPanel({
  meetings,
  showMenuSlot,
  agendaCounts,
  onAgenda,
  onMove,
  onCancel
}: {
  meetings: MeetingSummary[];
  /** Reserve the ⋯ column; decided once for Now and Upcoming together so their columns line up. */
  showMenuSlot: boolean;
  /** Agenda counts the tab's sheet loaded, by meeting id; newer than the list's agendaCount. */
  agendaCounts: Readonly<Record<string, number>>;
  onAgenda: (meeting: MeetingSummary) => void;
  onMove: (meeting: MeetingSummary) => void;
  onCancel: (meeting: MeetingSummary) => void;
}) {
  return (
    <Panel
      id="meetings-now"
      title="Join now"
      titleAs="h2"
      count={meetings.length}
      padding="none"
      bodyClassName={LIST_BODY}
    >
      <FoldList items={meetings} keyOf={(meeting) => meeting.id} className={ROW_LIST} rowClassName={MEETING_ROW_GRID}>
        {(meeting, index) => {
          const live = meeting.status === "LIVE";
          return (
            <>
              <RowLead
                label={live ? <LiveTag /> : <StatusTag tone="success">Starting</StatusTag>}
                time={pacificTimeLabel(meeting.startsAt)}
              />
              <RowTitle
                meeting={meeting}
                meta={durationAndCreator(meeting, formatDuration(meeting.durationMinutes))}
              />
              <MeetingRowActions
                meeting={meeting}
                joinable
                primary={index === 0}
                showMenuSlot={showMenuSlot}
                agendaCount={agendaCounts[meeting.id] ?? meeting.agendaCount}
                onAgenda={onAgenda}
                onMove={onMove}
                onCancel={onCancel}
              />
            </>
          );
        }}
      </FoldList>
    </Panel>
  );
});
