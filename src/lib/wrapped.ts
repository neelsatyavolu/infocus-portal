import type { PlatformRole } from "@prisma/client";
import type { WrappedArchetype, WrappedStats, WrappedTrack } from "@/src/lib/wrapped-types";

/** Wrapped unlocks for everyone at 12:00 PM Pacific on Tuesday, Dec 15, 2026 (PST = UTC−8). */
export const WRAPPED_RELEASE_AT = new Date("2026-12-15T20:00:00.000Z");
/**
 * Two weeks to come back and rewatch (the Home card stays up the whole time): 12:00 PM Pacific,
 * Tuesday Dec 29. After this, /wrapped and shared links stop working.
 */
export const WRAPPED_CLOSES_AT = new Date("2026-12-29T20:00:00.000Z");

export const WRAPPED_PATH = "/wrapped";

export function isWrappedReleased(now: Date = new Date()) {
  return now >= WRAPPED_RELEASE_AT && now < WRAPPED_CLOSES_AT;
}

/** Only the super admin can open Wrapped (and share links) before release, to check it. Everyone else, adviser included, waits. */
export function canPreviewWrapped(role: PlatformRole | null) {
  return role === "SUPER_ADMIN";
}

/** Whether this viewer may open Wrapped right now. */
export function canOpenWrapped(role: PlatformRole | null, now: Date = new Date()) {
  return isWrappedReleased(now) || (canPreviewWrapped(role) && now < WRAPPED_CLOSES_AT);
}

export function wrappedTrackFor(role: PlatformRole | null): WrappedTrack {
  if (role === "SUPER_ADMIN" || role === "ADVISER" || role === "EXECUTIVE_PRODUCER") return "exec";
  if (role === "ASSOCIATE_PRODUCER") return "producer";
  return "reporter";
}

const ARCHETYPES: Record<WrappedArchetype["key"], Omit<WrappedArchetype, "key" | "reasons">> = {
  showrunner: { name: "The Showrunner", line: "Grades, approvals, the queue. If it aired, it went through you." },
  critic: { name: "The Critic", line: "Every cut you touched got sharper." },
  editor: { name: "The Editor", line: "Cut, recut, recut again. You didn't stop until it was right." },
  anchor: { name: "The Anchor", line: "On set, on air, on time. The show leaned on you." },
  closer: { name: "The Closer", line: "You didn't just make packages. You got them on air." },
  storyteller: { name: "The Storyteller", line: "You found the story and told it." },
  newcomer: { name: "Just Getting Started", line: "Semester 2 is a blank tape. Time to fill it." }
};

function n(count: number, one: string, many = `${one}s`) {
  return `${count} ${count === 1 ? one : many}`;
}

/** Picks one archetype from the stats; the order is the tie-break. Reasons are only ever good news. */
export function wrappedArchetype(track: WrappedTrack, stats: WrappedStats): WrappedArchetype {
  const pick = (key: WrappedArchetype["key"], reasons: (string | false | null | undefined)[]): WrappedArchetype => ({
    key,
    ...ARCHETYPES[key],
    reasons: reasons.filter((r): r is string => Boolean(r)).slice(0, 2)
  });
  const { notesGiven, uploads, shows, packages, packageOfCycle, exec } = stats;
  if (track === "exec") {
    return pick("showrunner", [
      exec && exec.finalCutsGraded > 0 && `${n(exec.finalCutsGraded, "Final Cut")} graded`,
      exec && exec.showsPublished > 0 && `${n(exec.showsPublished, "show")} published`,
      notesGiven.count > 0 && `${n(notesGiven.count, "note")} left`
    ]);
  }
  if (notesGiven.count >= 40 || (track === "producer" && notesGiven.count >= 15)) {
    return pick("critic", [
      `${n(notesGiven.count, "note")} left for your classmates`,
      notesGiven.stagesReviewed > 0 && `${n(notesGiven.stagesReviewed, "stage")} reviewed`
    ]);
  }
  const mostVersions = uploads.mostVersions?.versions ?? 0;
  if (uploads.count >= 12 || mostVersions >= 4) {
    return pick("editor", [
      `${n(uploads.count, "upload")} this semester`,
      mostVersions >= 3 && `${mostVersions} versions of one cut`
    ]);
  }
  if (shows.anchored >= 2 || shows.crewed >= 8) {
    return pick("anchor", [
      shows.crewed > 0 && `${n(shows.crewed, "show")} crewed`,
      shows.anchored > 0 && `Anchored ${n(shows.anchored, "show")}`
    ]);
  }
  if (packages.aired >= 2 || packageOfCycle) {
    return pick("closer", [
      packages.aired > 0 && `${n(packages.aired, "package")} on air`,
      packageOfCycle && `Package of the Cycle, Cycle ${packageOfCycle.cycle}`
    ]);
  }
  const anything =
    packages.count + uploads.count + shows.crewed + notesGiven.count + stats.feedbackReceived.count + stats.livestreams.hours > 0;
  if (!anything) return pick("newcomer", []);
  return pick("storyteller", [
    packages.count > 0 && `${n(packages.count, "package")} made`,
    shows.crewed > 0 && `${n(shows.crewed, "show")} crewed`
  ]);
}

/**
 * Words that read as criticism. A "top word" that is one of these is left off: Wrapped only
 * celebrates (critique from Codex/Grok review, Dec 14).
 */
const UNKIND_WORDS = new Set([
  "redo", "late", "missing", "wrong", "fix", "fixed", "bad", "worse", "worst", "boring", "messy", "unclear",
  "shaky", "blurry", "loud", "quiet", "error", "errors", "problem", "problems", "issue", "issues", "again",
  "redone", "reshoot", "incomplete", "rejected", "reject", "fail", "failed", "sloppy", "weak", "confusing"
]);

export function kindTopWord(word: string | null): string | null {
  if (!word) return null;
  return UNKIND_WORDS.has(word.toLowerCase()) ? null : word;
}

/** Only top-five places are shown as a rank; below that the slide celebrates the catch count instead. */
export const WRAPPED_SHOWN_RANK_LIMIT = 5;
/** Below the top five, a season only shows when there are enough points to be proud of. */
export const WRAPPED_MIN_SHOWN_POINTS = 25;

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export const WRAPPED_DAY_LETTERS = ["M", "T", "W", "T", "F", "S", "S"] as const;

/** "Tue, 11 PM" for a Monday-first day and a 0–23 hour. */
export function busiestLabel(day: number, hour: number) {
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return `${DAYS[day] ?? "Mon"}, ${h} ${hour < 12 ? "AM" : "PM"}`;
}

export function formatHours(hours: number) {
  const rounded = Math.round(hours * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export const SEASON_NAMES = { halloween: "Halloween", thanksgiving: "Thanksgiving", christmas: "Christmas" } as const;

export type WrappedHeadline = { label: string; value: string };

/**
 * The few numbers on the share card and the public link: no topics, comments or grades.
 * Zero values are left out so nobody shares (or sees) a "0".
 */
export function wrappedHeadlines(track: WrappedTrack, stats: WrappedStats): WrappedHeadline[] {
  const out: WrappedHeadline[] = [];
  const add = (label: string, value: number | string | null | undefined) => {
    if (value === null || value === undefined || value === 0 || value === "0") return;
    out.push({ label, value: String(value) });
  };
  if (track === "exec" && stats.exec) {
    add("Class", stats.exec.members);
    add("Final Cuts graded", stats.exec.finalCutsGraded);
    add("Shows published", stats.exec.showsPublished);
  } else if (track === "producer") {
    add("Stages reviewed", stats.notesGiven.stagesReviewed);
    add("Notes given", stats.notesGiven.count);
    add("Packages", stats.packages.count);
  } else {
    add("Packages", stats.packages.count);
    add("Uploads", stats.uploads.count);
  }
  add("Shows crewed", stats.shows.crewed);
  if (stats.livestreams.isManager) add("Livestreams run", stats.livestreams.managed);
  else if (stats.livestreams.hours > 0) add("Livestream hours", formatHours(stats.livestreams.hours));
  // No "busiest hour" here: the card is public, and when a minor is usually online isn't for strangers.
  const best = [...stats.holidays]
    .filter((h) => h.rank !== null && h.rank <= WRAPPED_SHOWN_RANK_LIMIT)
    .sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99))[0];
  if (best) add(SEASON_NAMES[best.season], `#${best.rank}`);
  return out.slice(0, 6);
}
