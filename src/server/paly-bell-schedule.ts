import ICAL from "ical.js";
import { pacificDayStart, type ClassBoardClassSession } from "@/src/lib/class-board";
import { getProgramConfig } from "@/src/server/program-settings";

// Public Bell Schedule subscription linked from Paly's Daily Bell Schedule page.
const PALY_BELL_FEED = "https://www.paly.net/fs/calendar-manager/events.ics?feed_id=ce90a21c-b072-42f2-ab19-5b5bb53eda04";

const ORDINAL_WORDS = ["Zero", "First", "Second", "Third", "Fourth", "Fifth", "Sixth", "Seventh", "Eighth"];

/** "1st Period", "First Period" or "Period 1" (and the same for any period 0–8), as a regex source. */
function periodNameSource(period: number) {
  const word = ORDINAL_WORDS[period] ?? "";
  return `(?:${period}(?:st|nd|rd|th)?\\s*Period|${word ? `${word}\\s+Period|` : ""}Period\\s*${period}(?!\\d))`;
}

function periodMinutes(description: string, period: number) {
  const text = description.replace(/<[^>]*>/g, " ").replace(/&(?:nbsp|#160);/g, " ").replace(/&(?:ndash|mdash);/g, "-");
  const pattern = new RegExp(
    `\\b${periodNameSource(period)}\\s*(?:Final)?\\s*[:(]?\\s*(\\d{1,2}):([0-5]\\d)\\s*(AM|PM)?\\s*[-–—]\\s*(\\d{1,2}):([0-5]\\d)\\s*(AM|PM)?`,
    "i"
  );
  const match = text.match(pattern);
  if (!match) return null;
  const minutes = (hour: string, minute: string, meridiem?: string) => {
    const h = Number(hour);
    if (h > 23 || (meridiem && (h < 1 || h > 12))) return NaN;
    return (meridiem ? h % 12 + (meridiem.toUpperCase() === "PM" ? 12 : 0) : h) * 60 + Number(minute);
  };
  const start = minutes(match[1], match[2], match[3]);
  let end = minutes(match[4], match[5], match[6]);
  if (!match[6] && end <= start && Number(match[4]) < 12) end += 12 * 60;
  if (!Number.isFinite(start + end) || start < 6 * 60 || end <= start || end - start > 4 * 60) return null;
  return { start, end };
}

/** When `period` (InFocus's class period, 1 by default) meets on each date in [from, until). */
export function parsePalyClassSessions(ics: string, from: string, until: string, classPeriod = 1): ClassBoardClassSession[] {
  const calendar = new ICAL.Component(ICAL.parse(ics));
  if (calendar.name !== "vcalendar") throw new Error("Invalid bell schedule feed");
  const byDate = new Map<string, { priority: number; periods: Array<ReturnType<typeof periodMinutes>> }>();

  for (const component of calendar.getAllSubcomponents("vevent")) {
    const event = new ICAL.Event(component);
    if (event.isRecurrenceException()) continue;
    const recurring = event.isRecurring();
    const iterator = event.iterator();
    // Bound expansion of external recurrence rules. Only the requested window is retained.
    for (let count = 0; count < 5000; count += 1) {
      const occurrence = iterator.next();
      if (!occurrence || occurrence.toString().slice(0, 10) >= until) break;
      const details = event.getOccurrenceDetails(occurrence);
      const date = details.startDate.toString().slice(0, 10);
      if (date < from || date >= until) continue;
      const item = details.item;
      const priority = item.isRecurrenceException() ? 2 : recurring ? 0 : 1;
      const period = item.component.getFirstPropertyValue("status") === "CANCELLED" || /\bno school\b/i.test(item.summary)
        ? null : periodMinutes(item.description ?? "", classPeriod);
      const current = byDate.get(date);
      if (!current || priority > current.priority) byDate.set(date, { priority, periods: [period] });
      else if (priority === current.priority) current.periods.push(period);
    }
  }

  return [...byDate].sort(([a], [b]) => a.localeCompare(b)).flatMap(([date, { periods }]) => {
    const period = periods[0];
    // An unknown, cancelled, or conflicting replacement must not use regular hours.
    if (!period || periods.some((other) => !other || other.start !== period.start || other.end !== period.end)) return [];
    const midnight = pacificDayStart(date).getTime();
    return [{
      date,
      startsAt: new Date(midnight + period.start * 60_000).toISOString(),
      endsAt: new Date(midnight + period.end * 60_000).toISOString()
    }];
  });
}

/** Dates (YYYY-MM-DD) the bell schedule marks as finals, e.g. "Finals Periods (5, 6)" or "Period 1 Final". */
export function parsePalyFinalsDates(ics: string): string[] {
  const calendar = new ICAL.Component(ICAL.parse(ics));
  if (calendar.name !== "vcalendar") throw new Error("Invalid bell schedule feed");
  const dates = new Set<string>();

  for (const component of calendar.getAllSubcomponents("vevent")) {
    const event = new ICAL.Event(component);
    if (component.getFirstPropertyValue("status") === "CANCELLED") continue;
    if (!/\bfinals?\b/i.test(`${event.summary ?? ""} ${event.description ?? ""}`)) continue;
    if (!event.isRecurring()) {
      dates.add(event.startDate.toString().slice(0, 10));
      continue;
    }
    // Finals are single days. Bound the expansion in case a rule ever repeats one.
    const iterator = event.iterator();
    for (let count = 0; count < 60; count += 1) {
      const occurrence = iterator.next();
      if (!occurrence) break;
      dates.add(occurrence.toString().slice(0, 10));
    }
  }

  return [...dates].sort();
}

const LISTS_PERIODS = /\b(?:\d(?:st|nd|rd|th)\s*Period|Period\s*\d)/i;

/**
 * Dates (YYYY-MM-DD) of `period`'s final, e.g. "Period 1 Final (11:55-1:55)". InFocus does not
 * meet again until the first class after the break that follows it.
 */
export function parsePalyPeriodFinalDates(ics: string, period = 1): string[] {
  const calendar = new ICAL.Component(ICAL.parse(ics));
  if (calendar.name !== "vcalendar") throw new Error("Invalid bell schedule feed");
  const pattern = new RegExp(`\\b${periodNameSource(period)}\\s*Final\\b`, "i");
  const dates = new Set<string>();

  for (const component of calendar.getAllSubcomponents("vevent")) {
    if (component.getFirstPropertyValue("status") === "CANCELLED") continue;
    const event = new ICAL.Event(component);
    // Finals are one-off days; a recurring rule is a regular week, never a final.
    if (event.isRecurring()) continue;
    const text = `${event.summary ?? ""} ${(event.description ?? "").replace(/<[^>]*>/g, " ")}`;
    if (pattern.test(text)) dates.add(event.startDate.toString().slice(0, 10));
  }

  return [...dates].sort();
}

/**
 * Dates (YYYY-MM-DD) whose bell schedule lists periods but not `period` (InFocus's, 1 by
 * default), e.g. a Monday on the "(0, 5-7, PRIME)" schedule: InFocus does not meet. A date with
 * no bell schedule, a cancelled one or one that lists no periods is not counted: there is no evidence.
 */
export function parsePalyNoPeriodOneDates(ics: string, period = 1): string[] {
  const listsPeriod = new RegExp(`\\b${periodNameSource(period)}`, "i");
  const calendar = new ICAL.Component(ICAL.parse(ics));
  if (calendar.name !== "vcalendar") throw new Error("Invalid bell schedule feed");
  const byDate = new Map<string, { priority: number; texts: string[] }>();

  for (const component of calendar.getAllSubcomponents("vevent")) {
    const event = new ICAL.Event(component);
    if (event.isRecurrenceException()) continue;
    const recurring = event.isRecurring();
    const iterator = event.iterator();
    // A weekly rule covers one school year at most. Bound it in case a rule has no end.
    for (let count = 0; count < 400; count += 1) {
      const occurrence = iterator.next();
      if (!occurrence) break;
      const details = event.getOccurrenceDetails(occurrence);
      const date = details.startDate.toString().slice(0, 10);
      const item = details.item;
      const priority = item.isRecurrenceException() ? 2 : recurring ? 0 : 1;
      const cancelled = item.component.getFirstPropertyValue("status") === "CANCELLED";
      const text = cancelled ? "" : `${item.summary ?? ""} ${(item.description ?? "").replace(/<[^>]*>/g, " ")}`;
      const current = byDate.get(date);
      if (!current || priority > current.priority) byDate.set(date, { priority, texts: [text] });
      else if (priority === current.priority) current.texts.push(text);
      if (!recurring) break;
    }
  }

  return [...byDate]
    .filter(([, { texts }]) => texts.every((text) => LISTS_PERIODS.test(text) && !listsPeriod.test(text)))
    .map(([date]) => date)
    .sort();
}

/**
 * Every date (YYYY-MM-DD) that has a bell schedule. Used only for the first and last day of a
 * school year: the feed is not a reliable list of days off.
 */
export function parsePalySchoolDays(ics: string): string[] {
  const calendar = new ICAL.Component(ICAL.parse(ics));
  if (calendar.name !== "vcalendar") throw new Error("Invalid bell schedule feed");
  const dates = new Set<string>();

  for (const component of calendar.getAllSubcomponents("vevent")) {
    if (component.getFirstPropertyValue("status") === "CANCELLED") continue;
    const event = new ICAL.Event(component);
    if (!event.isRecurring()) {
      dates.add(event.startDate.toString().slice(0, 10));
      continue;
    }
    // A weekly rule covers one school year at most. Bound it in case a rule has no end.
    const iterator = event.iterator();
    for (let count = 0; count < 400; count += 1) {
      const occurrence = iterator.next();
      if (!occurrence) break;
      dates.add(occurrence.toString().slice(0, 10));
    }
  }

  return [...dates].sort();
}

/** The raw feed, uncached. Throws when it cannot be read, so a sync never acts on a bad response. */
export async function fetchPalyBellFeed(): Promise<string> {
  const response = await fetch(PALY_BELL_FEED, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`Bell schedule feed returned ${response.status}`);
  return response.text();
}

/** InFocus's class sessions (the period set in Admin → School calendar). Empty when the feed can't be read. */
export async function loadPalyClassSessions(from: string, until: string): Promise<ClassBoardClassSession[]> {
  try {
    const [response, { classPeriod }] = await Promise.all([
      fetch(PALY_BELL_FEED, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(5000) }),
      getProgramConfig()
    ]);
    if (!response.ok) return [];
    return parsePalyClassSessions(await response.text(), from, until, classPeriod);
  } catch {
    return [];
  }
}
