"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { IconButton } from "@/components/kit/icon-button";
import { NativeSelect } from "@/components/ui/native-select";
import type { GradebookWeek } from "@/src/lib/student-gradebook";
import { cn } from "@/src/lib/utils";

/** ‹ week ›: two step buttons around a select that fills the width it's given, all one height. */
export function WeekSwitcher({
  weeks,
  weekIndex,
  onWeekIndex,
  newIndexes,
  className
}: {
  weeks: GradebookWeek[];
  weekIndex: number;
  onWeekIndex: (index: number) => void;
  /** Weeks changed since the last visit; their options read "… (new)". */
  newIndexes?: ReadonlySet<number>;
  className?: string;
}) {
  const empty = weeks.length === 0;
  return (
    <div className={cn("flex w-full items-center gap-2", className)}>
      <IconButton
        label="Previous week"
        title="Previous week (←)"
        icon={ChevronLeft}
        variant="outline"
        tooltip={false}
        disabled={weekIndex <= 0}
        onClick={() => onWeekIndex(Math.max(0, weekIndex - 1))}
      />
      <label className="sr-only" htmlFor="grades-week-switcher">
        Week
      </label>
      <NativeSelect
        id="grades-week-switcher"
        value={weekIndex}
        disabled={empty}
        onChange={(event) => onWeekIndex(Number(event.target.value))}
        wrapperClassName="min-w-0 flex-1"
        className="h-control truncate"
      >
        {empty ? <option value={0}>No weeks yet</option> : null}
        {weeks.map((entry, index) => (
          <option key={entry.weekStart} value={index}>
            {newIndexes?.has(index) ? `${entry.label} (new)` : entry.label}
          </option>
        ))}
      </NativeSelect>
      <IconButton
        label="Next week"
        title="Next week (→)"
        icon={ChevronRight}
        variant="outline"
        tooltip={false}
        disabled={weekIndex >= weeks.length - 1}
        onClick={() => onWeekIndex(Math.min(weeks.length - 1, weekIndex + 1))}
      />
    </div>
  );
}
