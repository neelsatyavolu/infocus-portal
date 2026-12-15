import type { WrappedStats } from "@/src/lib/wrapped-types";

/**
 * Pure pieces of InFocus Wrapped (src/server/wrapped.ts): word counting, the Pacific activity
 * histogram, show-crew tallies and catch summaries. No database access, so tests can run them.
 */

const STOPWORDS = new Set(
  `about above after again against also although always among another anything anyway around because been before
  being below between both cant could couldnt didnt does doesnt doing done dont down during each else even ever every
  from further gonna great have havent having here hers herself himself however into itself just know like little
  made make maybe more most much must myself need needs never next only other ours ourselves over pretty quite
  rather really same shall should shouldnt some something still such sure than thank thanks that thats their theirs
  them themselves then there these they thing things think this those though through thru together very want wants
  wasnt well were what whats when where which while whom whose will with within without wont would wouldnt yeah yours
  yourself yourselves your youre youve okay good nice looks look lets`
    .split(/\s+/)
    .filter(Boolean)
);

const MIN_WORD_LENGTH = 4;

/** Lowercased words of a note: no links, no @-mentions, no punctuation or digits. */
function wordsOf(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/@\S+/g, " ")
    .replace(/['’]/g, "")
    .split(/[^a-z]+/)
    .filter((word) => word.length >= MIN_WORD_LENGTH && !STOPWORDS.has(word));
}

/** The most common meaningful word across `texts` (ties go to the alphabetically first), or null. */
export function topWord(texts: readonly string[]): string | null {
  const counts = new Map<string, number>();
  for (const text of texts) {
    for (const word of wordsOf(text)) counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  let best: string | null = null;
  let bestCount = 0;
  for (const [word, count] of counts) {
    if (count > bestCount || (count === bestCount && best !== null && word < best)) {
      best = word;
      bestCount = count;
    }
  }
  return best;
}

const PACIFIC_PARTS = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Los_Angeles",
  weekday: "short",
  hour: "numeric",
  hourCycle: "h23"
});

const WEEKDAY_INDEX: Record<string, number> = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };

/** Pacific weekday (0 = Monday) and hour (0–23) of an instant. */
export function pacificDayHour(at: Date): { day: number; hour: number } {
  const parts = PACIFIC_PARTS.formatToParts(at);
  const weekday = parts.find((part) => part.type === "weekday")?.value ?? "Mon";
  const hour = Number(parts.find((part) => part.type === "hour")?.value ?? 0) % 24;
  return { day: WEEKDAY_INDEX[weekday] ?? 0, hour };
}

/** 9 PM through 3:59 AM. */
export function isLateHour(hour: number) {
  return hour >= 21 || hour < 4;
}

export const MIN_BUSIEST_EVENTS = 10;

function argMax(values: readonly number[]) {
  return values.reduce((best, value, index) => (value > values[best]! ? index : best), 0);
}

/** When they were most active, in Pacific time; null with fewer than MIN_BUSIEST_EVENTS timestamps. */
export function busiestFrom(timestamps: readonly Date[]): WrappedStats["busiest"] {
  if (timestamps.length < MIN_BUSIEST_EVENTS) return null;
  const byDay = Array.from({ length: 7 }, () => 0);
  const byHour = Array.from({ length: 24 }, () => 0);
  let late = 0;
  for (const at of timestamps) {
    const { day, hour } = pacificDayHour(at);
    byDay[day]! += 1;
    byHour[hour]! += 1;
    if (isLateHour(hour)) late += 1;
  }
  const total = timestamps.length;
  return { day: argMax(byDay), hour: argMax(byHour), byDay, lateShare: Math.round((late / total) * 1000) / 1000, total };
}

export type ShowDay = { date: string; assignments: Record<string, string>; anchors: readonly string[] };

/** Shows crewed (any assigned role), their most frequent role, and shows anchored. */
export function showCrewStats(days: readonly ShowDay[], isMe: (name: string) => boolean): WrappedStats["shows"] {
  const crewedDates = new Set<string>();
  const anchoredDates = new Set<string>();
  const roleCounts = new Map<string, number>();
  for (const day of days) {
    for (const [role, name] of Object.entries(day.assignments)) {
      if (!isMe(name)) continue;
      crewedDates.add(day.date);
      roleCounts.set(role, (roleCounts.get(role) ?? 0) + 1);
    }
    if (day.anchors.some(isMe)) anchoredDates.add(day.date);
  }
  let topRole: string | null = null;
  let topCount = 0;
  for (const [role, count] of roleCounts) {
    if (count > topCount || (count === topCount && topRole !== null && role < topRole)) {
      topRole = role;
      topCount = count;
    }
  }
  return { crewed: crewedDates.size, topRole, anchored: anchoredDates.size };
}

/** Assignments JSON as role → name, dropping blanks and anything that isn't a string. */
export function readRoleMap(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).filter(
      (entry): entry is [string, string] => typeof entry[1] === "string" && entry[1].trim().length > 0
    )
  );
}

export function readNameList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((name): name is string => typeof name === "string" && name.trim().length > 0) : [];
}

export type CatchLabel = { one: string; many: string };

/** "88 pies, 3 golden leaves": the two kinds caught most, most first. */
export function catchDetail<K extends string>(counts: Readonly<Record<K, number>>, labels: Readonly<Record<K, CatchLabel>>): string {
  return (Object.keys(labels) as K[])
    .filter((kind) => (counts[kind] ?? 0) > 0)
    .sort((a, b) => counts[b] - counts[a])
    .slice(0, 2)
    .map((kind) => `${counts[kind]} ${counts[kind] === 1 ? labels[kind].one : labels[kind].many}`)
    .join(", ");
}

/** On the Publishing Queue with a show date on or before today (Pacific date key). */
export function isAired(row: { queuedForAirAt: Date | null; queuedForShowDate: string | null }, todayKey: string) {
  return row.queuedForAirAt !== null && row.queuedForShowDate !== null && row.queuedForShowDate <= todayKey;
}

export type ApprovalTiming = { at: Date; submittedAt: readonly Date[] };

/** Fewest minutes between an upload and the user's approval of it (the latest upload before that approval). */
export function fastestApprovalMinutes(approvals: readonly ApprovalTiming[]): number | null {
  let best: number | null = null;
  for (const approval of approvals) {
    const before = approval.submittedAt.filter((at) => at.getTime() <= approval.at.getTime());
    if (before.length === 0) continue;
    const latest = Math.max(...before.map((at) => at.getTime()));
    const minutes = Math.round((approval.at.getTime() - latest) / 60_000);
    if (best === null || minutes < best) best = minutes;
  }
  return best;
}
