import type { TypingBatch, TypingKind } from "@/src/lib/applications/typing-log";

/**
 * What reviewers see of one answer's typing log. The flags are prompts to look closer or ask in the
 * interview, never a verdict: dictation, a fast typist, or copying one's own notes can set them off.
 */

/** A gap longer than this counts as a pause; only this much of it counts as active time. */
const ACTIVE_GAP_MS = 5000;
/** A gap longer than this starts a new visit. */
const VISIT_GAP_MS = 10 * 60_000;
/** One edit adding more than this wasn't typed key by key. */
const LARGE_INSERT_CHARS = 40;
/** Text that turned up with no logged edit; below this it's ignored. */
const UNLOGGED_CHARS = 20;
const FAST_WPM = 110;
/** Too few characters to give a speed. */
const WPM_MIN_CHARS = 50;
const FAST_MIN_CHARS = 200;
const LOW_REVISION = 0.03;
const LOW_REVISION_MIN_CHARS = 300;
/** Spread of the time between keys (standard deviation / mean). People are far above this; scripts are near 0. */
const EVEN_SPREAD = 0.3;
const EVEN_MIN_KEYS = 100;
const KEY_GAP_MS = 2000;
const MAX_POINTS = 160;
const MAX_MOMENTS = 40;

export type TypingVisit = { at: string; ms: number; typed: number; deleted: number; length: number };
export type TypingMoment = { at: string; type: "blocked" | "inserted"; chars: number };
export type TypingSummary = {
  recorded: boolean;
  flags: string[];
  activeMs: number;
  wpm: number | null;
  typed: number;
  deleted: number;
  /** Autocorrect and spellcheck changes, and fixes taken from the built-in checker. */
  corrections: number;
  checkerFixes: number;
  blockedPastes: number;
  longestPauseMs: number;
  visits: TypingVisit[];
  moments: TypingMoment[];
  /** [active ms so far, answer length] */
  points: [number, number][];
  marks: { x: number; y: number; type: TypingMoment["type"] }[];
};

type Edit = { at: number; session: string; kind: TypingKind; added: number; removed: number; length: number };

const plural = (value: number, one: string) => `${value.toLocaleString("en-US")} ${one}${value === 1 ? "" : "s"}`;

function editsFor(batches: TypingBatch[], answer: number): Edit[] {
  return batches.flatMap((batch) =>
    batch.events
      .filter((event) => event[1] === answer)
      .map(([ms, , kind, added, removed, length]) => ({ at: batch.start + ms, session: batch.session, kind, added, removed, length }))
  );
}

/** Characters that turned up without a logged edit. `edits` are grouped by session, in order. */
function unloggedChars(edits: Edit[], finalLength: number) {
  let total = 0;
  let longest = 0;
  edits.forEach((edit, index) => {
    const before = edit.length - (edit.kind === "b" ? 0 : edit.added - edit.removed);
    const previous = edits[index - 1];
    // A new session can start from any earlier saved length (another tab, or a cut answer put back).
    const known = previous?.session === edit.session ? previous.length : longest;
    total += Math.max(0, before - known);
    longest = Math.max(longest, before, edit.length);
  });
  return total + Math.max(0, finalLength - longest);
}

function isEvenlyTimed(edits: Edit[]) {
  const gaps = edits.flatMap((edit, index) => {
    const previous = edits[index - 1];
    if (!previous || edit.kind !== "t" || edit.added !== 1) return [];
    const gap = edit.at - previous.at;
    return gap >= 0 && gap < KEY_GAP_MS ? [gap] : [];
  });
  if (gaps.length < EVEN_MIN_KEYS) return false;
  const mean = gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length;
  const deviation = Math.sqrt(gaps.reduce((sum, gap) => sum + (gap - mean) ** 2, 0) / gaps.length);
  return mean === 0 || deviation / mean < EVEN_SPREAD;
}

function thin<T>(items: T[], max: number): T[] {
  if (items.length <= max) return items;
  return Array.from({ length: max }, (_, index) => items[Math.round((index * (items.length - 1)) / (max - 1))]!);
}

/** The typing summary for one answer, or null when there's nothing to say (no text and no log). */
export function summarizeTyping(batches: TypingBatch[], answer: number, text: string): TypingSummary | null {
  const grouped = editsFor(batches, answer);
  if (!grouped.length && !text) return null;
  const edits = [...grouped].sort((a, b) => a.at - b.at);

  let activeMs = 0;
  let longestPauseMs = 0;
  const visits: TypingVisit[] = [];
  const moments: TypingMoment[] = [];
  const marks: TypingSummary["marks"] = [];
  const points: [number, number][] = [];
  edits.forEach((edit, index) => {
    const gap = index ? edit.at - edits[index - 1]!.at : 0;
    const at = new Date(edit.at).toISOString();
    const newVisit = index === 0 || gap > VISIT_GAP_MS;
    if (!newVisit) longestPauseMs = Math.max(longestPauseMs, gap);
    const step = newVisit ? 0 : Math.min(gap, ACTIVE_GAP_MS);
    activeMs += step;
    if (newVisit) visits.push({ at, ms: 0, typed: 0, deleted: 0, length: 0 });
    const visit = visits[visits.length - 1]!;
    visit.ms += step;
    visit.length = edit.length;
    if (edit.kind === "t") visit.typed += edit.added;
    if (edit.kind === "t" || edit.kind === "d") visit.deleted += edit.removed;
    points.push([activeMs, edit.length]);
    const inserted = (edit.kind === "t" || edit.kind === "r") && edit.added > LARGE_INSERT_CHARS;
    if (edit.kind === "b" || inserted) {
      const type = edit.kind === "b" ? ("blocked" as const) : ("inserted" as const);
      moments.push({ at, type, chars: edit.added });
      marks.push({ x: activeMs, y: edit.length, type });
    }
  });

  const typed = visits.reduce((sum, visit) => sum + visit.typed, 0);
  const deleted = visits.reduce((sum, visit) => sum + visit.deleted, 0);
  const keyed = edits.filter((edit) => edit.kind === "t" && edit.added <= LARGE_INSERT_CHARS).reduce((sum, edit) => sum + edit.added, 0);
  const wpm = activeMs > 0 && keyed >= WPM_MIN_CHARS ? Math.round(keyed / 5 / (activeMs / 60_000)) : null;
  const blockedPastes = edits.filter((edit) => edit.kind === "b").length;
  const insertedChars = moments.filter((moment) => moment.type === "inserted").reduce((sum, moment) => sum + moment.chars, 0);
  const unlogged = unloggedChars(grouped, text.length);

  const flags = edits.length
    ? [
        blockedPastes ? `Tried to paste or drop text ${plural(blockedPastes, "time")}` : null,
        insertedChars ? `${plural(insertedChars, "character")} went in all at once (dictation or a keyboard's clipboard can do this)` : null,
        unlogged > UNLOGGED_CHARS ? `${plural(unlogged, "character")} appeared without being typed here` : null,
        wpm !== null && keyed >= FAST_MIN_CHARS && wpm > FAST_WPM ? `Unusually fast: ${wpm} words a minute` : null,
        isEvenlyTimed(edits) ? "Unusually even timing between keys" : null,
        typed >= LOW_REVISION_MIN_CHARS && deleted / typed < LOW_REVISION ? "Almost no revising, as when copying from finished text" : null
      ].filter((flag): flag is string => flag !== null)
    : ["No typing was recorded for this answer"];

  return {
    recorded: edits.length > 0,
    flags,
    activeMs,
    wpm,
    typed,
    deleted,
    corrections: edits.filter((edit) => edit.kind === "r").length,
    checkerFixes: edits.filter((edit) => edit.kind === "c").length,
    blockedPastes,
    longestPauseMs,
    visits,
    moments: moments.slice(0, MAX_MOMENTS),
    points: thin(points, MAX_POINTS),
    marks: marks.slice(0, MAX_MOMENTS)
  };
}
