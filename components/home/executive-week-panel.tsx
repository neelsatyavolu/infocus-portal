"use client";

import { useState } from "react";
import Link from "next/link";
import { InlineError } from "@/components/kit/alert";
import { Panel, PanelLink } from "@/components/kit/panel";
import { HOME_LIST_CLASS } from "@/components/home/executive-list";
import { addDaysToDateKey, parseDateKeyUtc } from "@/src/lib/show-assignment";
import { cn } from "@/src/lib/utils";
import type { WeekDeadline, WeekEvent } from "@/src/server/executive-dashboard";

export function ExecutiveWeekPanel({ deadlines, events, today, className }: {
  deadlines: WeekDeadline[] | null;
  events: WeekEvent[] | null;
  today: string;
  className?: string;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const dates = Array.from({ length: 7 }, (_, i) => addDaysToDateKey(today, i));
  const items = [
    ...(events ?? []),
    ...(deadlines ?? []).map((d) => ({
      ...d, title: d.label, kind: "deadline", href: "/package-cycles"
    }))
  ].filter((item) => !selected || item.dateKey === selected)
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  return (
    <Panel
      id="home-week"
      title="Schedule"
      titleAs="h2"
      padding="none"
      className={className}
      actions={<PanelLink href="/master-calendar">Calendar</PanelLink>}
    >
      <div className="flex h-8 items-center justify-between gap-2 px-4 text-sm text-muted-foreground md:px-6">
        {parseDateKeyUtc(selected ?? today).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })}
        {selected && (
          <button type="button" className="-my-1.5 h-11 rounded-sm font-medium text-accent underline-offset-4 hover:underline md:h-8" onClick={() => setSelected(null)}>
            Show all
          </button>
        )}
      </div>
      <div className="grid grid-cols-7 gap-1 px-2 pb-3 pt-1 md:px-4" role="group" aria-label="Filter by date">
        {dates.map((key) => {
          const date = parseDateKeyUtc(key);
          const on = selected ? selected === key : key === today;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={selected === key}
              aria-current={key === today ? "date" : undefined}
              aria-label={date.toLocaleDateString("en-US", { dateStyle: "full", timeZone: "UTC" })}
              onClick={() => setSelected(selected === key ? null : key)}
              className={cn(
                "flex min-w-0 flex-col items-center gap-0.5 rounded-md py-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                selected === key ? "bg-primary text-primary-foreground" : on ? "bg-selected" : "hover:bg-well"
              )}
            >
              <span className={cn("text-xs", selected !== key && "text-muted-foreground")}>
                {date.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" })}
              </span>
              <span className="text-[15px] font-medium">{date.getUTCDate()}</span>
            </button>
          );
        })}
      </div>
      {!deadlines && <InlineError className="px-4 pb-3 md:px-6">Couldn’t load the cycle dates.</InlineError>}
      {!events && <InlineError className="px-4 pb-3 md:px-6">Couldn’t load the calendar.</InlineError>}
      <div aria-live="polite">
        {items.length ? (
          <ul aria-label="Schedule" className={HOME_LIST_CLASS}>
            {items.map((item) => (
              <li key={item.key}>
                <Link
                  href={item.href as never}
                  className="flex min-h-11 items-baseline gap-3 rounded-md px-3 py-2.5 text-sm transition-colors hover:bg-well focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                >
                  <span className="w-[5.5rem] shrink-0 text-[13px] text-muted-foreground">{item.dateLabel}</span>
                  <span className="min-w-0 flex-1 break-words font-medium">{item.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : deadlines && events ? (
          <p className="px-4 pb-5 pt-1 text-sm text-muted-foreground md:px-6">No upcoming shows, livestreams or deadlines{selected ? " for this day" : ""}.</p>
        ) : null}
      </div>
    </Panel>
  );
}
