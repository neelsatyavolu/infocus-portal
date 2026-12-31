"use client";

import { useMemo, useState, type MouseEvent } from "react";
import { ChevronRight } from "lucide-react";
import { WEEKDAYS, groupHolidayRuns, type DayFailure, type DayModel, type WeekRow } from "@/components/master-calendar/calendar-model";
import { DayCell } from "@/components/master-calendar/day-cell";
import { HolidayRunBar } from "@/components/master-calendar/holiday-run";
import { cn } from "@/src/lib/utils";

const LABEL_CLASS = "text-[13px] font-medium text-muted-foreground";

/** Grid columns a run of days off spans (written out in full so Tailwind finds them). */
const RUN_SPAN: Record<number, string> = {
  2: "@min-[50rem]:col-span-2",
  3: "@min-[50rem]:col-span-3",
  4: "@min-[50rem]:col-span-4",
  5: "@min-[50rem]:col-span-5"
};

/**
 * The month. It is its own container: from 50rem wide it is one rounded 5-column grid (weekday
 * labels in the same plane, 1px lines, equal-height weeks; 10rem a column at minimum); narrower it is an agenda, one card of day rows per week. Same DOM
 * either way; week wrappers become `display: contents` in the grid. In the grid, a run of days
 * off with the same label is one short bar; in the agenda each of those days keeps its row.
 * The agenda opens at this week: weeks already over fold behind one "earlier" row (the grid
 * shows the whole month, so it never folds).
 */
export function MonthBoard({
  rows,
  loading,
  selectedDate,
  showSelection,
  canEdit,
  savingDates,
  failedDates,
  onSelect,
  onImageMenu
}: {
  rows: WeekRow[];
  loading: boolean;
  selectedDate: string | null;
  showSelection: boolean;
  canEdit: boolean;
  savingDates: ReadonlySet<string>;
  failedDates: Readonly<Record<string, DayFailure>>;
  onSelect: (dateKey: string, fromKeyboard: boolean) => void;
  onImageMenu?: (dateKey: string, event: MouseEvent<HTMLDivElement>) => void;
}) {
  const [earlierOpen, setEarlierOpen] = useState(false);
  const [shownDate, setShownDate] = useState<string | null>(null);
  const boardRows = useMemo(() => rows.map((row) => ({ ...row, cells: groupHolidayRuns(row.segments) })), [rows]);
  // Weeks whose days are all over, before the first week that still has a day to come.
  const firstCurrent = rows.findIndex((row) => row.days.some((day) => !day.isPast));
  const pastCount = firstCurrent === -1 ? 0 : firstCurrent;
  const pastDates = new Set(rows.slice(0, pastCount).flatMap((row) => row.days.map((day) => day.dateKey)));
  // Stepping or Today onto an earlier day opens them, so the picked day is always on the board.
  if (selectedDate !== shownDate) {
    setShownDate(selectedDate);
    if (selectedDate && pastDates.has(selectedDate)) setEarlierOpen(true);
  }

  function renderDay(day: DayModel) {
    return (
      <DayCell
        key={day.dateKey}
        day={day}
        saving={savingDates.has(day.dateKey)}
        failed={failedDates[day.dateKey]?.kind === "save"}
        selected={day.dateKey === selectedDate}
        showSelection={showSelection}
        canEdit={canEdit}
        onSelect={onSelect}
        onImageMenu={canEdit ? onImageMenu : undefined}
      />
    );
  }

  function renderWeek(row: (typeof boardRows)[number]) {
    return (
      <section
        key={row.key}
        id={`master-calendar-${row.key}`}
        aria-label={row.hasToday ? `This week, ${row.label}` : `Week of ${row.label}`}
        className="scroll-mt-[calc(var(--app-header-h,3.5rem)+0.75rem)] space-y-2 @min-[50rem]:contents"
      >
        <h2 className={cn("flex h-8 items-center gap-2 @min-[50rem]:hidden", LABEL_CLASS)}>
          {row.hasToday ? (
            <>
              <span className="text-foreground">This week</span>
              <span aria-hidden>·</span>
            </>
          ) : null}
          {row.label}
        </h2>
        <div className="divide-y divide-border overflow-hidden rounded-xl bg-card @min-[50rem]:contents @min-[50rem]:divide-y-0">
          {row.cells.map((segment) => {
            if (segment.type === "blank") {
              return <div key={segment.key} aria-hidden className="hidden bg-background @min-[50rem]:block" />;
            }
            if (segment.type === "run") {
              return (
                <div key={segment.key} className={cn("min-w-0 @min-[50rem]:grid", RUN_SPAN[segment.days.length])}>
                  <div className="divide-y divide-border @min-[50rem]:hidden">{segment.days.map(renderDay)}</div>
                  <HolidayRunBar
                    days={segment.days}
                    label={segment.label}
                    selectedDate={selectedDate}
                    showSelection={showSelection}
                    savingDates={savingDates}
                    failedDates={failedDates}
                    onSelect={onSelect}
                  />
                </div>
              );
            }
            return renderDay(segment.day);
          })}
        </div>
      </section>
    );
  }

  return (
    <div
      aria-busy={loading || undefined}
      className={cn("@container min-w-0 transition-opacity", loading && "opacity-60")}
    >
      <div className="space-y-5 @min-[50rem]:grid @min-[50rem]:grid-cols-5 @min-[50rem]:gap-px @min-[50rem]:space-y-0 @min-[50rem]:overflow-hidden @min-[50rem]:rounded-xl @min-[50rem]:bg-border">
        {WEEKDAYS.map((weekday) => (
          <div key={weekday} aria-hidden className={cn("hidden h-11 items-center bg-card px-3 @min-[50rem]:flex", LABEL_CLASS)}>
            {weekday}
          </div>
        ))}

        {pastCount > 0 ? (
          <div className="@min-[50rem]:contents">
            <button
              type="button"
              aria-expanded={earlierOpen}
              onClick={() => setEarlierOpen((open) => !open)}
              className={cn(
                "flex h-11 w-full items-center gap-2 rounded-xl bg-card px-4 transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring @min-[50rem]:hidden",
                LABEL_CLASS
              )}
            >
              <ChevronRight className={cn("size-4 transition-transform duration-[420ms] ease-spring", earlierOpen && "rotate-90")} aria-hidden />
              {pastCount === 1 ? `Last week (${rows[0].label})` : `${pastCount} earlier weeks`}
            </button>
            {/* Reveal's movement, but only in the agenda: in the grid these boxes disappear. */}
            <div
              className={cn(
                "grid transition-[grid-template-rows,visibility] ease-[var(--unfold)] motion-reduce:transition-none @min-[50rem]:contents @min-[50rem]:visible",
                earlierOpen ? "visible grid-rows-[1fr] duration-[420ms]" : "invisible grid-rows-[0fr] duration-200"
              )}
            >
              <div className="min-h-0 overflow-hidden @min-[50rem]:contents">
                <div className="space-y-5 pt-5 @min-[50rem]:contents">{boardRows.slice(0, pastCount).map(renderWeek)}</div>
              </div>
            </div>
          </div>
        ) : null}

        {boardRows.slice(pastCount).map(renderWeek)}
      </div>
    </div>
  );
}
