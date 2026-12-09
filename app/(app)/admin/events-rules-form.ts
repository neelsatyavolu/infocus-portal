import type { EventsPolicy } from "@/src/lib/policy/events-policy";
import type { PolicyFieldError } from "@/src/lib/policy/policy-errors";

/**
 * Admin → Class rules → events, the pure half: Pacific wall times for the contest moments, and
 * the Spirit Week rows. Pure, so it is tested without a browser.
 */

const TIME_ZONE = "America/Los_Angeles";

const wallClock = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23"
});

function pacificParts(date: Date) {
  const parts = Object.fromEntries(wallClock.formatToParts(date).map((part) => [part.type, part.value]));
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second)
  };
}

/** Minutes Pacific time is ahead of UTC at `date` (−480 in winter, −420 in summer). */
function pacificOffsetMinutes(date: Date) {
  const p = pacificParts(date);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((asUtc - Math.floor(date.getTime() / 1000) * 1000) / 60_000);
}

const pad = (value: number) => String(value).padStart(2, "0");

/** "2026-11-05T23:59:59.999-08:00" → "2026-11-05T23:59" (Pacific), for <input type="datetime-local">. */
export function instantToPacificLocal(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const p = pacificParts(date);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`;
}

/**
 * "2026-11-05T23:59" (Pacific) → "2026-11-05T23:59:00-08:00". `endOfMinute` gives :59.999, so a
 * contest that closes at 11:59 PM runs to the end of that minute. "" or a bad value → "".
 */
export function pacificLocalToInstant(local: string, endOfMinute = false) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local);
  if (!match) return "";
  const [year, month, day, hour, minute] = match.slice(1).map(Number);
  const wall = Date.UTC(year, month - 1, day, hour, minute);
  // The offset at the guess, then again at the corrected moment (right across a DST change).
  let offset = pacificOffsetMinutes(new Date(wall));
  offset = pacificOffsetMinutes(new Date(wall - offset * 60_000));
  const sign = offset < 0 ? "-" : "+";
  const abs = Math.abs(offset);
  const seconds = endOfMinute ? "59.999" : "00";
  return `${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}:${seconds}${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

/** The first error at `path` or inside it ("events.spiritWeek.days.1" matches its date and theme). */
export function errorAt(errors: readonly PolicyFieldError[], path: string) {
  return errors.find((error) => error.path === path || error.path.startsWith(`${path}.`))?.message ?? null;
}

export type SpiritDayDraft = { date: string; theme: string; brunch: boolean };
export type SpiritWeekDraft = { days: readonly SpiritDayDraft[]; nightRally: string };

export function spiritWeekDraft(spiritWeek: EventsPolicy["spiritWeek"]): SpiritWeekDraft {
  const brunch = new Set(spiritWeek.brunchFilmerDates);
  return {
    days: spiritWeek.days.map((day) => ({ date: day.date, theme: day.theme, brunch: brunch.has(day.date) })),
    nightRally: spiritWeek.nightRallyDate ?? ""
  };
}

/** Back to the policy's shape. Brunch filmers and the night rally can only be on a listed day. */
export function spiritWeekPolicy(draft: SpiritWeekDraft): EventsPolicy["spiritWeek"] {
  const dates = new Set(draft.days.map((day) => day.date));
  return {
    days: draft.days.map((day) => ({ date: day.date, theme: day.theme })),
    brunchFilmerDates: draft.days.filter((day) => day.brunch && day.date).map((day) => day.date),
    nightRallyDate: draft.nightRally && dates.has(draft.nightRally) ? draft.nightRally : null
  };
}

/** A day's date changed: the night rally follows it if it was on that day. */
export function moveSpiritDay(draft: SpiritWeekDraft, index: number, date: string): SpiritWeekDraft {
  const previous = draft.days[index]?.date;
  return {
    days: draft.days.map((day, at) => (at === index ? { ...day, date } : day)),
    nightRally: previous && draft.nightRally === previous ? date : draft.nightRally
  };
}

/** The day after the last one (or blank), for "Add a day". */
export function nextDateKey(dateKey: string | undefined) {
  if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return "";
  const date = new Date(`${dateKey}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}
