import ICAL from "ical.js";
import { BELL_FEED_SOURCE } from "@/src/lib/no-class-days";
import { isSeededHoliday, utcWeekdayFromDateKey } from "@/src/lib/school-schedule";
import { SCHOOL_YEAR_SOURCE } from "@/src/lib/school-year-days";
import { addDaysToDateKey } from "@/src/lib/show-assignment";

/** SchoolCalendarDay.source for no-school days read from Paly's school calendar. */
export const SCHOOL_FEED_SOURCE = "school-feed";

export type SchoolHoliday = { date: string; label: string };

/** A break or holiday runs a few weeks at most. Longer spans are a feed mistake and are cut. */
const MAX_EVENT_DAYS = 31;
/** Bound on how many times a repeating event is expanded. */
const MAX_OCCURRENCES = 400;

/**
 * Event names that mean students have no school: "No School - Labor Day", "Winter Break",
 * "Local Holiday", "Holiday - Independence Day", "Teacher Work Day - Grades 9-12",
 * "Staff Development Day". Not "Last Day of School", "Early Release Day" or "Spring Break Camp".
 */
const NO_SCHOOL_PATTERNS = [
  /\bno school\b/i,
  /\bbreak$/i,
  /^holiday\s*[-–—:]/i,
  /\blocal holiday\b/i,
  /\b(?:teacher|staff) (?:work|development) day\b/i,
  /^staff development$/i,
  /\bdistrict day\b/i
];

function cleanSummary(summary: string) {
  return summary.trim().replace(/\s+clone$/i, "").trim();
}

export function isNoSchoolEvent(summary: string) {
  const text = cleanSummary(summary);
  return NO_SCHOOL_PATTERNS.some((pattern) => pattern.test(text));
}

/** "No School - Martin Luther King Jr. Day" → "Martin Luther King Jr. Day"; a bare "No School" stays. */
export function holidayLabel(summary: string) {
  const text = cleanSummary(summary);
  return text.replace(/^no school\s*[-–—:]\s*/i, "").trim() || "No School";
}

/** Each date (YYYY-MM-DD) from `start` up to, not including, `end`; just `start` when `end` is not later. */
function spanDates(start: string, end: string | null) {
  const dates = [start];
  for (let date = addDaysToDateKey(start, 1); end && date < end && dates.length < MAX_EVENT_DAYS; date = addDaysToDateKey(date, 1)) {
    dates.push(date);
  }
  return dates;
}

/**
 * Weekdays Paly's school calendar (the main campus calendar, not the bell schedule) marks as no
 * school, with the event's name as the label. Multi-day events cover every day up to their end
 * date, and repeating events are expanded. When several events fall on one day the most specific
 * (longest) name wins, so "Martin Luther King Jr. Day" beats a plain "No School".
 */
export function parsePalySchoolHolidays(ics: string): SchoolHoliday[] {
  const calendar = new ICAL.Component(ICAL.parse(ics));
  if (calendar.name !== "vcalendar") throw new Error("Invalid school calendar feed");
  const labels = new Map<string, string>();

  const add = (start: string, end: string | null, summary: string) => {
    const label = holidayLabel(summary);
    for (const date of spanDates(start, end)) {
      const weekday = utcWeekdayFromDateKey(date);
      if (weekday === 0 || weekday === 6) continue;
      const current = labels.get(date);
      if (!current || label.length > current.length || (label.length === current.length && label < current)) {
        labels.set(date, label);
      }
    }
  };

  for (const component of calendar.getAllSubcomponents("vevent")) {
    if (component.getFirstPropertyValue("status") === "CANCELLED") continue;
    const event = new ICAL.Event(component);
    if (!isNoSchoolEvent(event.summary ?? "")) continue;
    if (!event.isRecurring()) {
      add(event.startDate.toString().slice(0, 10), event.endDate?.toString().slice(0, 10) ?? null, event.summary);
      continue;
    }
    const iterator = event.iterator();
    for (let count = 0; count < MAX_OCCURRENCES; count += 1) {
      const occurrence = iterator.next();
      if (!occurrence) break;
      const details = event.getOccurrenceDetails(occurrence);
      add(
        details.startDate.toString().slice(0, 10),
        details.endDate?.toString().slice(0, 10) ?? null,
        details.item.summary ?? event.summary
      );
    }
  }

  return [...labels].map(([date, label]) => ({ date, label })).sort((a, b) => a.date.localeCompare(b.date));
}

/** Sources a school-calendar holiday may replace: days generated from the school years or the bell schedule. */
const REPLACEABLE_SOURCES = new Set([SCHOOL_FEED_SOURCE, SCHOOL_YEAR_SOURCE, BELL_FEED_SOURCE]);

/**
 * Which no-school days a sync should write and remove. Only today and later change: past days are
 * history. Hand-set days, finals weeks and the built-in 2026–27 holidays keep their own row. A
 * holiday replaces a generated summer, pre-first-show or no-class day. A feed with no holidays
 * changes nothing, so a broken or empty feed can never put classes back on a break.
 */
export function planSchoolHolidaySync(input: {
  holidays: readonly SchoolHoliday[];
  existing: ReadonlyArray<{ date: string; source: string }>;
  /** YYYY-MM-DD. */
  today: string;
}): { upsert: SchoolHoliday[]; remove: string[] } {
  if (input.holidays.length === 0) {
    return { upsert: [], remove: [] };
  }
  const sourceByDate = new Map(input.existing.map((row) => [row.date, row.source]));
  const desired = input.holidays.filter((day) => day.date >= input.today && !isSeededHoliday(day.date));
  const wanted = new Set(desired.map((day) => day.date));
  return {
    upsert: desired.filter((day) => REPLACEABLE_SOURCES.has(sourceByDate.get(day.date) ?? SCHOOL_FEED_SOURCE)),
    remove: input.existing
      .filter((row) => row.source === SCHOOL_FEED_SOURCE && row.date >= input.today && !wanted.has(row.date))
      .map((row) => row.date)
      .sort()
  };
}
