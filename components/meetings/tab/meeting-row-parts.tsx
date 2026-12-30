import type { ReactNode } from "react";
import type { MeetingSummary } from "@/src/lib/meetings/types";
import { cn } from "@/src/lib/utils";
import { AccessTag } from "./meeting-rows";

/**
 * One grid for every meeting row on the tab (Now, Upcoming): lead | title block | actions from
 * md, so the lead column, titles and action slots line up across panels (the panels share one
 * ⋯ slot decision, see anyRowMenu). On phones the lead (day or status, and time) is its own line
 * above the title, so the title gets the width beside the actions. A phone-only Join line spans
 * the whole row (MeetingRowActions). The 5.5rem lead fits the widest state ("Starting").
 */
export const MEETING_ROW_GRID =
  "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 py-3 md:grid-cols-[5.5rem_minmax(0,1fr)_auto] md:gap-x-4";

/** The side padding of the Panel header, on the list itself, so row dividers start at the text. */
export const ROW_INSET = "px-4 md:px-6";
export const ROW_LIST = `divide-y divide-border ${ROW_INSET}`;
/** Room under the last row of a flush list. */
export const LIST_BODY = "pb-2";

/** Row controls: 44px touch targets on phones, 32px from md (every control in a row matches). */
export const ROW_CONTROL = "h-control md:h-control-sm";

/**
 * The lead: the day (or a StatusTag) and the start time. From md it's a column of two lines,
 * matching the title and its caption; on phones it's one line across the row, with `phoneAside`
 * (the "Opens 9:10 PM" time) at its right end.
 */
export function RowLead({ label, time, phoneAside }: { label: ReactNode; time: string; phoneAside?: ReactNode }) {
  return (
    <div className="col-span-2 flex min-w-0 items-center gap-2 text-[13px] leading-5 text-muted-foreground md:col-span-1 md:flex-col md:items-start md:gap-0 md:self-start">
      {typeof label === "string" ? <span className="max-w-full truncate font-medium text-foreground">{label}</span> : label}
      <span>{time}</span>
      {phoneAside ? <span className="ml-auto whitespace-nowrap md:hidden">{phoneAside}</span> : null}
    </div>
  );
}

/** Title (up to two lines), then a meta line with the access tag in the status zone beside it. */
export function RowTitle({
  meeting,
  meta,
  className
}: {
  meeting: Pick<MeetingSummary, "title" | "access" | "inviteeCount">;
  meta: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <p className="line-clamp-2 break-words text-sm leading-5 font-medium text-foreground" title={meeting.title}>
        {meeting.title}
      </p>
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 text-[13px] leading-5 text-muted-foreground">
        <span className="min-w-0 truncate">{meta}</span>
        <AccessTag meeting={meeting} />
      </div>
    </div>
  );
}

/** "1 h · Sage": the creator only for one-off meetings (the series has no single creator). */
export function durationAndCreator(meeting: Pick<MeetingSummary, "createdByName" | "seriesKey">, duration: string) {
  return meeting.createdByName && !meeting.seriesKey ? `${duration} · ${meeting.createdByName}` : duration;
}
