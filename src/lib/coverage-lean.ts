import { z } from "zod";
import { LEAN_SCREEN_SYSTEM, LEAN_STORY_SYSTEM } from "@/src/lib/coverage-lean-prompts";

/**
 * Reading one story for the political-lean check: the screen (titles only), the full reading
 * (with the transcript), quote verification, and combining repeat runs. Aggregation is in
 * src/lib/coverage-lean-report.ts. Pure: the server side is src/server/coverage-lean.ts.
 */

export const LEAN_RELEVANCE = ["none", "local_civic", "partisan_issue"] as const;
export type LeanRelevance = (typeof LEAN_RELEVANCE)[number];
export type LeanConfidence = "low" | "medium" | "high";
export type LeanSide = "left" | "right" | "neutral" | "n/a";

export type TranscriptSegment = { start: number; text: string };

export const LEAN_SELECTION_SIDES = ["left", "right", "both", "neither"] as const;
export type LeanSelectionSide = (typeof LEAN_SELECTION_SIDES)[number];
const NO_SELECTION = { side: "neither" as LeanSelectionSide, reason: "" };

/** A quote checked against the transcript; `at` is its start in seconds when there was one. */
export type LeanQuote = { text: string; at: number | null };

export type LeanStoryReading = {
  depth: "screen" | "full";
  relevance: LeanRelevance;
  opinion: boolean;
  issues: string[];
  position: number;
  positionQuotes: LeanQuote[];
  language: number;
  loadedTerms: { quote: LeanQuote; side: LeanSide; neutral: string }[];
  sourcing: number;
  sources: { role: string; side: LeanSide; seconds: number | null }[];
  flags: { kind: string; quote: LeanQuote }[];
  omission: string | null;
  /** Whose concerns the story's topic centers (AllSides' "story choice"). Never part of the lean score. */
  selection: { side: LeanSelectionSide; reason: string };
  confidence: LeanConfidence;
  summary: string;
  /** Whether a transcript was read (else the title only). */
  transcript: boolean;
  /** Quotes the model gave that weren't in the transcript. */
  droppedQuotes: number;
};

/** The story's lean on AllSides' -6..+6 scale, or null when it touches no partisan issue. */
export function storyLean(reading: LeanStoryReading): number | null {
  return reading.relevance === "partisan_issue" ? reading.position + reading.language + reading.sourcing : null;
}

// ——— AllSides bands ———

export type LeanLabel = "Left" | "Lean Left" | "Center" | "Lean Right" | "Right";

export function leanLabel(score: number): LeanLabel {
  if (score <= -3) return "Left";
  if (score <= -1) return "Lean Left";
  if (score < 1) return "Center";
  if (score < 3) return "Lean Right";
  return "Right";
}

// ——— Transcripts ———

/** About 6,000 tokens: a 10-minute package fits; a 2-hour game livestream is cut. */
export const LEAN_TRANSCRIPT_MAX_CHARS = 24_000;

function clock(seconds: number) {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

export function formatTranscript(segments: TranscriptSegment[]) {
  const text = segments.map((segment) => `[${clock(segment.start)}] ${segment.text}`).join("\n");
  return text.length > LEAN_TRANSCRIPT_MAX_CHARS ? `${text.slice(0, LEAN_TRANSCRIPT_MAX_CHARS)}\n[transcript cut here]` : text;
}

export function formatQuoteTime(at: number | null) {
  return at === null ? null : clock(at);
}

const normalize = (text: string) => text.toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, " ").trim();

/**
 * Finds `quote` in the transcript (ignoring case, punctuation and line breaks) and returns where
 * it starts, or null when the model made it up. Captions split sentences across segments, so the
 * search runs over the joined text.
 */
export function locateQuote(quote: string, segments: TranscriptSegment[], fallbackText: string): LeanQuote | null {
  const needle = normalize(quote);
  if (needle.length < 3) return null;
  if (!segments.length) return normalize(fallbackText).includes(needle) ? { text: quote.trim(), at: null } : null;
  let joined = "";
  const starts: { offset: number; start: number }[] = [];
  for (const segment of segments) {
    starts.push({ offset: joined.length, start: segment.start });
    joined += `${normalize(segment.text)} `;
  }
  const index = joined.indexOf(needle);
  if (index < 0) return null;
  const owner = starts.filter((entry) => entry.offset <= index).at(-1);
  return { text: quote.trim(), at: owner?.start ?? null };
}

// ——— The screen ———

export type LeanScreenInput = { key: string; title: string; text: string };

export function buildLeanScreenMessages(stories: LeanScreenInput[]) {
  const lines = stories.map((story, index) => `${index + 1}. ${story.text || story.title}`);
  return { system: LEAN_SCREEN_SYSTEM, user: lines.join("\n") };
}

function parseJsonObject(content: string): unknown {
  const start = content.indexOf("{");
  const end = content.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(content.slice(start, end + 1));
  } catch {
    return null;
  }
}

const relevanceSchema = z.string().trim().toLowerCase().pipe(z.enum(LEAN_RELEVANCE));
const indexSchema = z.union([z.number(), z.string().trim().regex(/^\d+$/).transform(Number)]).pipe(z.number().int());

const screenReplySchema = z.object({
  stories: z.array(z.object({ n: indexSchema, relevance: relevanceSchema.catch("none"), opinion: z.boolean().catch(false) }))
});

export type LeanScreenResult = { relevance: LeanRelevance; opinion: boolean };

/** Screen results by story key. Stories the reply skipped are left out and screened again next run. */
export function parseLeanScreenReply(content: string, stories: LeanScreenInput[]): Map<string, LeanScreenResult> {
  const parsed = screenReplySchema.safeParse(parseJsonObject(content));
  if (!parsed.success) throw new Error("The screen reply was not the expected JSON.");
  return new Map(
    parsed.data.stories.flatMap((entry) => {
      const story = stories[entry.n - 1];
      return story ? [[story.key, { relevance: entry.relevance, opinion: entry.opinion }] as const] : [];
    })
  );
}

/** A screened story that won't get a full reading. */
export function screenOnlyReading(result: LeanScreenResult): LeanStoryReading {
  return {
    depth: "screen", relevance: result.relevance, opinion: result.opinion, issues: [], position: 0, positionQuotes: [], language: 0,
    loadedTerms: [], sourcing: 0, sources: [], flags: [], omission: null, selection: NO_SELECTION, confidence: "low", summary: "",
    transcript: false, droppedQuotes: 0
  };
}

// ——— The full reading ———

export function buildLeanStoryMessages(input: { title: string; date: string; opinion: boolean; transcript: string | null }) {
  const kind = input.opinion ? "Published as commentary or opinion." : "Published as news or a feature.";
  const body = input.transcript ? `Transcript:\n${input.transcript}` : "No transcript: judge from the title alone, with low confidence.";
  return { system: LEAN_STORY_SYSTEM, user: `Title: ${input.title}\nDate: ${input.date}\n${kind}\n\n${body}` };
}

const score = z.union([z.number(), z.string().trim().transform(Number)]).pipe(z.number()).transform((value) => Math.max(-2, Math.min(2, Math.round(value)))).catch(0);
const side = z.string().trim().toLowerCase().pipe(z.enum(["left", "right", "neutral", "n/a"])).catch("n/a");
const text = (max: number) => z.string().transform((value) => value.replace(/\s+/g, " ").trim().slice(0, max));

const storyReplySchema = z.object({
  relevance: relevanceSchema,
  opinion: z.boolean().catch(false),
  issues: z.array(text(80)).catch([]),
  position: z.object({ score, quotes: z.array(z.string()).catch([]) }).catch({ score: 0, quotes: [] }),
  language: z
    .object({ score, terms: z.array(z.object({ quote: z.string(), side, neutral: text(80).catch("") })).catch([]) })
    .catch({ score: 0, terms: [] }),
  sourcing: z
    .object({
      score,
      sources: z.array(z.object({ role: text(40).catch("source"), side, seconds: z.number().nullable().catch(null) })).catch([])
    })
    .catch({ score: 0, sources: [] }),
  flags: z.array(z.object({ kind: text(40), quote: z.string() })).catch([]),
  omission: z.string().nullable().catch(null),
  selection: z
    .object({ side: z.string().trim().toLowerCase().pipe(z.enum(LEAN_SELECTION_SIDES)), reason: text(200).catch("") })
    .catch(NO_SELECTION),
  confidence: z.enum(["low", "medium", "high"]).catch("low"),
  summary: text(300).catch("")
});

/**
 * Sourcing has no quotes to check, so it can't carry a story on its own: with no position or
 * language evidence, one-sided sourcing moves a story at most one point (Lean, never Left/Right).
 */
export function sourcingScore(score: number, sources: number, position: number, language: number) {
  if (!sources) return 0;
  return position === 0 && language === 0 ? Math.max(-1, Math.min(1, score)) : score;
}

/**
 * Validates a full reading against the transcript: quotes that aren't in it are dropped, and a
 * nonzero position or language score with no quote left falls to 0. Without a transcript the
 * reading is low confidence.
 */
export function parseLeanStoryReply(content: string, input: { segments: TranscriptSegment[]; title: string }): LeanStoryReading {
  const parsed = storyReplySchema.safeParse(parseJsonObject(content));
  if (!parsed.success) throw new Error("The story reply was not the expected JSON.");
  const reply = parsed.data;
  let dropped = 0;
  const check = (quote: string) => {
    const found = locateQuote(quote, input.segments, input.title);
    if (!found) dropped += 1;
    return found;
  };
  const positionQuotes = reply.position.quotes.flatMap((quote) => check(quote) ?? []);
  const loadedTerms = reply.language.terms.flatMap((term) => {
    const quote = check(term.quote);
    return quote ? [{ quote, side: term.side, neutral: term.neutral }] : [];
  });
  const flags = reply.flags.flatMap((flag) => {
    const quote = check(flag.quote);
    return quote ? [{ kind: flag.kind, quote }] : [];
  });
  const transcript = input.segments.length > 0;
  const quoted = positionQuotes.length + loadedTerms.length + flags.length;
  const lowered = !transcript || (dropped > 0 && dropped >= quoted);
  return {
    depth: "full",
    relevance: reply.relevance,
    opinion: reply.opinion,
    issues: reply.issues.filter(Boolean),
    position: positionQuotes.length ? reply.position.score : 0,
    positionQuotes,
    language: loadedTerms.length ? reply.language.score : 0,
    loadedTerms,
    sourcing: sourcingScore(reply.sourcing.score, reply.sourcing.sources.length, positionQuotes.length ? reply.position.score : 0, loadedTerms.length ? reply.language.score : 0),
    sources: reply.sourcing.sources,
    flags,
    omission: reply.omission?.trim() || null,
    selection: reply.relevance === "partisan_issue" ? reply.selection : NO_SELECTION,
    confidence: lowered ? "low" : reply.confidence,
    summary: reply.summary,
    transcript,
    droppedQuotes: dropped
  };
}

/**
 * Repeat runs of one partisan story: keeps the run with the median lean, and marks the story low
 * confidence when the runs disagree by more than 2 points.
 */
export function combineLeanRuns(runs: LeanStoryReading[]): LeanStoryReading {
  if (!runs.length) throw new Error("No runs to combine.");
  const partisanVotes = runs.filter((run) => run.relevance === "partisan_issue").length;
  if (partisanVotes * 2 <= runs.length) return runs.find((run) => run.relevance !== "partisan_issue") ?? runs[0];
  const scored = runs.filter((run) => run.relevance === "partisan_issue").sort((a, b) => (storyLean(a) ?? 0) - (storyLean(b) ?? 0));
  const median = scored[Math.floor((scored.length - 1) / 2)];
  const leans = scored.map((run) => storyLean(run) ?? 0);
  const spread = Math.max(...leans) - Math.min(...leans);
  // Story choice by majority across the runs (the median run's may be the odd one out).
  const votes = new Map<LeanSelectionSide, number>();
  for (const run of scored) votes.set(run.selection?.side ?? "neither", (votes.get(run.selection?.side ?? "neither") ?? 0) + 1);
  const side = [...votes].sort((a, b) => b[1] - a[1])[0][0];
  const selection = median.selection?.side === side ? median.selection : scored.find((run) => run.selection?.side === side)!.selection;
  const combined = { ...median, selection };
  return spread > 2 ? { ...combined, confidence: "low" } : combined;
}
