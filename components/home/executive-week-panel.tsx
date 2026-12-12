"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarDays } from "lucide-react";
import { InlineError } from "@/components/kit/alert";
import { addDaysToDateKey, parseDateKeyUtc } from "@/src/lib/show-assignment";
import { cn } from "@/src/lib/utils";
import type { WeekDeadline, WeekEvent } from "@/src/server/executive-dashboard";

export function ExecutiveWeekPanel({ deadlines, events, today }: {
  deadlines: WeekDeadline[] | null;
  events: WeekEvent[] | null;
  today: string;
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
    <section aria-labelledby="home-week">
      <div className="mb-4 flex min-h-10 items-center justify-between gap-2">
        <h2 id="home-week" className="text-2xl font-semibold tracking-tight">Schedule</h2>
        <Link className="inline-flex h-10 items-center gap-2 text-sm font-medium text-brand-green hover:underline" href="/master-calendar">
          Calendar <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
      <div className="border border-border bg-card px-3 sm:px-5">
        <div className="flex min-h-14 items-center gap-2 text-sm font-medium">
          <CalendarDays className="size-4 text-brand-green" aria-hidden />
          {parseDateKeyUtc(selected ?? today).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })}
          {selected && <button className="ml-auto h-10 text-brand-green" onClick={() => setSelected(null)}>Show all</button>}
        </div>
        <div className="grid grid-cols-[repeat(7,minmax(40px,1fr))] gap-1 overflow-x-auto pb-4" role="group" aria-label="Filter by date">
          {dates.map((key) => {
            const date = parseDateKeyUtc(key);
            return (
              <button
                key={key}
                aria-pressed={selected === key}
                aria-current={key === today ? "date" : undefined}
                aria-label={date.toLocaleDateString("en-US", { dateStyle: "full", timeZone: "UTC" })}
                onClick={() => setSelected(selected === key ? null : key)}
                className={cn("flex flex-col items-center gap-1 rounded-md py-2 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                  selected === key ? "bg-primary text-primary-foreground" : "hover:bg-[var(--ink-3)]",
                  !selected && key === today && "bg-brand-green/10 text-brand-green")}
              >
                <span className="text-[11px] uppercase tracking-wider">{date.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" })}</span>
                <span className="font-mono-broadcast font-medium">{date.getUTCDate()}</span>
              </button>
            );
          })}
        </div>
        {!deadlines && <InlineError>Couldn’t load the cycle dates.</InlineError>}
        {!events && <InlineError>Couldn’t load the calendar.</InlineError>}
        <div aria-live="polite" className="divide-y divide-border border-t border-border">
          {items.map((item) => (
            <Link href={item.href as never} key={item.key} className="block py-4 hover:bg-[var(--ink-3)]">
              <div className={cn("border-l-[3px] pl-4", item.kind === "show" ? "border-brand-green" : "border-border")}>
                <p className="text-[13px] text-muted-foreground">{item.dateLabel}</p>
                <p className="mt-1 break-words text-sm font-medium">{item.title}</p>
              </div>
            </Link>
          ))}
          {!items.length && deadlines && events && (
            <p className="py-6 text-sm text-muted-foreground">No upcoming shows, livestreams or deadlines{selected ? " for this day" : ""}.</p>
          )}
        </div>
      </div>
    </section>
  );
}
