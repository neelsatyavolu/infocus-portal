import { COVERAGE_AREA_LABELS, coverageGroup, type CoverageArea } from "@/src/lib/coverage-groups";
import type { CoverageSource } from "@/src/lib/coverage";
import {
  leanLabel,
  storyLean,
  type LeanConfidence,
  type LeanLabel,
  type LeanQuote,
  type LeanRelevance,
  type LeanSelectionSide,
  type LeanSide,
  type LeanStoryReading
} from "@/src/lib/coverage-lean";

/**
 * Turns per-story readings into the outlet-level report the Political lean tab shows. News and
 * commentary are scored apart (as AllSides rates a paper's news and opinion pages apart); only
 * stories that touch a partisan issue count toward a score, so a semester of sports doesn't read
 * as "very Center". Topic choice is shown, never scored.
 */

export type LeanEntry = {
  id: string;
  title: string;
  url: string | null;
  storyDate: string;
  source: CoverageSource;
  groups: string[];
  videoId: string | null;
  reading: LeanStoryReading;
};

export type LeanBucketConfidence = "not_rated" | "low" | "medium";

export type LeanBucket = {
  count: number;
  score: number | null;
  /** 90% bootstrap interval. */
  low: number | null;
  high: number | null;
  label: LeanLabel | null;
  confidence: LeanBucketConfidence;
  /** Stories at each whole lean from -6 to +6 (13 bins), so the average never hides the spread. */
  spread: number[];
  /** Stories in the left bands (≤ -1), Center, and the right bands (≥ +1). */
  sides: { left: number; center: number; right: number };
};

export type LeanEvidence = {
  id: string;
  title: string;
  url: string | null;
  storyDate: string;
  source: CoverageSource;
  videoId: string | null;
  opinion: boolean;
  lean: number;
  position: number;
  language: number;
  sourcing: number;
  confidence: LeanConfidence;
  summary: string;
  issues: string[];
  positionQuotes: LeanQuote[];
  loadedTerms: { quote: LeanQuote; side: LeanSide; neutral: string }[];
  sourceSides: Record<"left" | "right" | "neutral", number>;
  omission: string | null;
  transcript: boolean;
  selection: { side: LeanSelectionSide; reason: string };
};

export type LeanReport = {
  windowStart: string;
  generatedAt: string;
  totals: { stories: number; read: number; transcripts: number; relevance: Record<LeanRelevance, number> };
  topicMix: { area: CoverageArea; label: string; stories: number; partisan: number }[];
  news: LeanBucket;
  commentary: LeanBucket;
  /** Partisan issues where every source with a side came from that one side. */
  oneSided: { issue: string; side: "left" | "right"; stories: number }[];
  evidence: LeanEvidence[];
  craft: { id: string; title: string; url: string | null; videoId: string | null; kind: string; quote: LeanQuote }[];
  /** Story choice across partisan stories: whose concerns the topics centered. Shown, never in the lean score. */
  selection: LeanSelection;
};

export type LeanSelection = {
  left: number;
  right: number;
  both: number;
  neither: number;
  /** The side most topics centered when coverage is lopsided, else null. */
  lopsided: "left" | "right" | null;
  /** Issues and how many stories centered each, by side. */
  issues: { issue: string; side: "left" | "right" | "both"; stories: number }[];
  /** The stories' own reasons, for the evidence list. */
  stories: { id: string; title: string; side: LeanSelectionSide; reason: string }[];
};

/** Coverage is lopsided when at least 4 stories took a side's topic and 75% of them were one side's. */
export const LEAN_LOPSIDED_MIN = 4;
const LOPSIDED_SHARE = 0.75;

export function summarizeSelection(partisan: { id: string; title: string; reading: LeanStoryReading }[]): LeanSelection {
  const sideOf = (reading: LeanStoryReading): LeanSelectionSide => reading.selection?.side ?? "neither";
  const count = (side: LeanSelectionSide) => partisan.filter((entry) => sideOf(entry.reading) === side).length;
  const left = count("left");
  const right = count("right");
  const sided = left + right;
  const lopsided = sided >= LEAN_LOPSIDED_MIN ? (left / sided >= LOPSIDED_SHARE ? "left" : right / sided >= LOPSIDED_SHARE ? "right" : null) : null;
  const tally = new Map<string, { side: "left" | "right" | "both"; stories: number }>();
  for (const entry of partisan) {
    const side = sideOf(entry.reading);
    if (side === "neither") continue;
    for (const issue of new Set(entry.reading.issues.map((name) => name.toLowerCase()))) {
      const key = `${side}:${issue}`;
      tally.set(key, { side, stories: (tally.get(key)?.stories ?? 0) + 1 });
    }
  }
  return {
    left,
    right,
    both: count("both"),
    neither: count("neither"),
    lopsided,
    issues: [...tally].map(([key, value]) => ({ issue: key.slice(key.indexOf(":") + 1), ...value })).sort((a, b) => b.stories - a.stories || a.issue.localeCompare(b.issue)),
    stories: partisan.map((entry) => ({ id: entry.id, title: entry.title, side: sideOf(entry.reading), reason: entry.reading.selection?.reason ?? "" }))
  };
}

/** Not enough partisan stories to say anything below this; Ad Fontes asks for 15 before rating. */
export const LEAN_MIN_RATED = 5;
export const LEAN_MEDIUM_AT = 15;
const WEIGHT: Record<LeanConfidence, number> = { high: 1, medium: 0.6, low: 0.3 };
const BOOTSTRAP_ROUNDS = 1000;
const EVIDENCE_LIMIT = 40;
const CRAFT_LIMIT = 40;

/** A seeded generator, so the same readings always give the same interval. */
function mulberry32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function weightedMean(points: { lean: number; weight: number }[]) {
  const total = points.reduce((sum, point) => sum + point.weight, 0);
  return total ? points.reduce((sum, point) => sum + point.lean * point.weight, 0) / total : 0;
}

const bandIndex = (score: number) => ["Left", "Lean Left", "Center", "Lean Right", "Right"].indexOf(leanLabel(score));
const round = (value: number) => Math.round(value * 100) / 100;

export function scoreBucket(points: { lean: number; confidence: LeanConfidence }[]): LeanBucket {
  const count = points.length;
  const spread = Array.from({ length: 13 }, (_, index) => points.filter((point) => Math.round(point.lean) === index - 6).length);
  const sides = {
    left: points.filter((point) => point.lean <= -1).length,
    center: points.filter((point) => point.lean > -1 && point.lean < 1).length,
    right: points.filter((point) => point.lean >= 1).length
  };
  if (count < LEAN_MIN_RATED) return { count, score: null, low: null, high: null, label: null, confidence: "not_rated", spread, sides };
  const weighted = points.map((point) => ({ lean: point.lean, weight: WEIGHT[point.confidence] }));
  const score = weightedMean(weighted);
  const random = mulberry32(count * 7919 + Math.round(score * 1000));
  const means = Array.from({ length: BOOTSTRAP_ROUNDS }, () =>
    weightedMean(Array.from({ length: count }, () => weighted[Math.floor(random() * count)]))
  ).sort((a, b) => a - b);
  const low = means[Math.floor(BOOTSTRAP_ROUNDS * 0.05)];
  const high = means[Math.ceil(BOOTSTRAP_ROUNDS * 0.95) - 1];
  const steady = Math.abs(bandIndex(low) - bandIndex(high)) <= 1;
  const shaky = points.filter((point) => point.confidence === "low").length > count / 4;
  // Without a student panel checking the model, Medium is the ceiling (AllSides' High needs more methods).
  const confidence: LeanBucketConfidence = count >= LEAN_MEDIUM_AT && steady && !shaky ? "medium" : "low";
  return { count, score: round(score), low: round(low), high: round(high), label: leanLabel(score), confidence, spread, sides };
}

function areaOf(groups: string[]): CoverageArea | null {
  for (const id of groups) {
    const group = coverageGroup(id);
    if (group) return group.area;
  }
  return null;
}

function sideTally(reading: LeanStoryReading) {
  return reading.sources.reduce(
    (tally, source) => (source.side === "left" || source.side === "right" || source.side === "neutral" ? { ...tally, [source.side]: tally[source.side] + 1 } : tally),
    { left: 0, right: 0, neutral: 0 }
  );
}

function oneSidedIssues(partisan: LeanEntry[]) {
  const byIssue = new Map<string, { left: number; right: number; stories: number }>();
  for (const entry of partisan) {
    const tally = sideTally(entry.reading);
    for (const issue of new Set(entry.reading.issues.map((name) => name.toLowerCase()))) {
      const current = byIssue.get(issue) ?? { left: 0, right: 0, stories: 0 };
      byIssue.set(issue, { left: current.left + tally.left, right: current.right + tally.right, stories: current.stories + 1 });
    }
  }
  return [...byIssue]
    .flatMap(([issue, tally]): LeanReport["oneSided"] => {
      if (tally.left && !tally.right) return [{ issue, side: "left", stories: tally.stories }];
      if (tally.right && !tally.left) return [{ issue, side: "right", stories: tally.stories }];
      return [];
    })
    .sort((a, b) => b.stories - a.stories || a.issue.localeCompare(b.issue));
}

export function buildLeanReport(entries: LeanEntry[], windowStart: Date, now = new Date()): LeanReport {
  const relevance = { none: 0, local_civic: 0, partisan_issue: 0 } satisfies Record<LeanRelevance, number>;
  for (const entry of entries) relevance[entry.reading.relevance] += 1;
  const partisan = entries.filter((entry) => entry.reading.relevance === "partisan_issue");
  const point = (entry: LeanEntry) => ({ lean: storyLean(entry.reading) ?? 0, confidence: entry.reading.confidence });

  const mix = new Map<CoverageArea, { stories: number; partisan: number }>();
  for (const entry of entries) {
    const area = areaOf(entry.groups);
    if (!area) continue;
    const current = mix.get(area) ?? { stories: 0, partisan: 0 };
    mix.set(area, { stories: current.stories + 1, partisan: current.partisan + Number(entry.reading.relevance === "partisan_issue") });
  }

  const evidence = partisan
    .map((entry): LeanEvidence => ({
      id: entry.id,
      title: entry.title,
      url: entry.url,
      storyDate: entry.storyDate,
      source: entry.source,
      videoId: entry.videoId,
      opinion: entry.reading.opinion,
      lean: storyLean(entry.reading) ?? 0,
      position: entry.reading.position,
      language: entry.reading.language,
      sourcing: entry.reading.sourcing,
      confidence: entry.reading.confidence,
      summary: entry.reading.summary,
      issues: entry.reading.issues,
      positionQuotes: entry.reading.positionQuotes,
      loadedTerms: entry.reading.loadedTerms,
      sourceSides: sideTally(entry.reading),
      omission: entry.reading.omission,
      transcript: entry.reading.transcript,
      selection: entry.reading.selection ?? { side: "neither", reason: "" }
    }))
    .sort((a, b) => Math.abs(b.lean) - Math.abs(a.lean) || b.storyDate.localeCompare(a.storyDate))
    .slice(0, EVIDENCE_LIMIT);

  const craft = entries
    .filter((entry) => entry.reading.depth === "full")
    .flatMap((entry) => entry.reading.flags.map((flag) => ({ id: entry.id, title: entry.title, url: entry.url, videoId: entry.videoId, kind: flag.kind, quote: flag.quote })))
    .slice(0, CRAFT_LIMIT);

  return {
    windowStart: windowStart.toISOString(),
    generatedAt: now.toISOString(),
    totals: {
      stories: entries.length,
      read: entries.filter((entry) => entry.reading.depth === "full").length,
      transcripts: entries.filter((entry) => entry.reading.transcript).length,
      relevance
    },
    topicMix: [...mix]
      .map(([area, counts]) => ({ area, label: COVERAGE_AREA_LABELS[area], ...counts }))
      .sort((a, b) => b.stories - a.stories),
    news: scoreBucket(partisan.filter((entry) => !entry.reading.opinion).map(point)),
    commentary: scoreBucket(partisan.filter((entry) => entry.reading.opinion).map(point)),
    oneSided: oneSidedIssues(partisan),
    evidence,
    craft,
    selection: summarizeSelection(partisan)
  };
}
