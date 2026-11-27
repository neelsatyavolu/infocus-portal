/**
 * A season's days as inclusive "MM-DD" bounds, evaluated in the viewer's (device's) local time.
 * Each season file (halloween.ts, thanksgiving.ts, christmas.ts) builds its window from the same
 * constants its own `is…Season` check uses, so the web and GET /api/public/seasons can't drift.
 */
export type SeasonWindow = { start: string; end: string };

/** "MM-DD" for a 0-based month (like Date) and a day of the month. */
export function monthDay(month: number, day: number): string {
  return `${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Whether `key` ("MM-DD") falls inside the window (windows never wrap past Dec 31). */
export function isInWindow(window: SeasonWindow, key: string): boolean {
  return key >= window.start && key <= window.end;
}

/** "MM-DD" of `now` in local time. */
export function localMonthDay(now: Date): string {
  return monthDay(now.getMonth(), now.getDate());
}

const DAY_MS = 86_400_000;
const pacificDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Los_Angeles",
  year: "numeric",
  month: "2-digit",
  day: "2-digit"
});

/** "YYYY-MM-DD" of `now` in Pacific time. */
export function pacificDay(now: Date): string {
  return pacificDate.format(now);
}

/** The Pacific calendar year of `now` (a season's board year: Dec 31 evening is still that year). */
export function pacificYear(now: Date): number {
  return Number(pacificDay(now).slice(0, 4));
}

/**
 * Whether `now` (Pacific) is inside the window, give or take `slackDays` on either side, so a
 * device a time zone or two away, or a batch sent just after midnight, still counts.
 */
export function inWindowPacific(window: SeasonWindow, now: Date, slackDays = 1): boolean {
  const [year, month, day] = pacificDay(now).split("-").map(Number);
  const today = Date.UTC(year, month - 1, day);
  const bound = (y: number, key: string) => {
    const [m, d] = key.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return [year - 1, year, year + 1].some(
    (y) => today >= bound(y, window.start) - slackDays * DAY_MS && today <= bound(y, window.end) + slackDays * DAY_MS
  );
}
