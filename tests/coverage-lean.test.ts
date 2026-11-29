import { describe, expect, it } from "vitest";
import {
  buildLeanStoryMessages,
  combineLeanRuns,
  formatTranscript,
  leanLabel,
  locateQuote,
  parseLeanScreenReply,
  parseLeanStoryReply,
  screenOnlyReading,
  sourcingScore,
  storyLean,
  type LeanStoryReading
} from "@/src/lib/coverage-lean";
import { LEAN_MIN_RATED, buildLeanReport, scoreBucket, summarizeSelection, type LeanEntry } from "@/src/lib/coverage-lean-report";

const segments = [
  { start: 0, text: "Good morning, Paly." },
  { start: 12.5, text: "Students walked out today to protest" },
  { start: 15, text: "ICE thugs raiding our neighborhoods." },
  { start: 40, text: "One student said the raids keep people safe." }
];

function reading(overrides: Partial<LeanStoryReading> = {}): LeanStoryReading {
  return { ...screenOnlyReading({ relevance: "partisan_issue", opinion: false }), depth: "full", confidence: "medium", transcript: true, ...overrides };
}

describe("labels", () => {
  it("uses AllSides' bands on the -6..+6 scale", () => {
    expect([-4, -3, -2, -1, -0.5, 0.9, 1, 2.99, 3].map(leanLabel)).toEqual(
      ["Left", "Left", "Lean Left", "Lean Left", "Center", "Center", "Lean Right", "Lean Right", "Right"]
    );
  });

  it("only gives a lean to stories that touch a partisan issue", () => {
    expect(storyLean(reading({ position: -1, language: -2, sourcing: -1 }))).toBe(-4);
    expect(storyLean(reading({ relevance: "local_civic", position: 1 }))).toBeNull();
  });
});

describe("transcripts and quotes", () => {
  it("timestamps the transcript", () => {
    expect(formatTranscript(segments).split("\n")[1]).toBe("[0:12] Students walked out today to protest");
  });

  it("finds quotes across caption lines, ignoring case and punctuation, and rejects made-up ones", () => {
    expect(locateQuote("to protest ICE thugs", segments, "")).toEqual({ text: "to protest ICE thugs", at: 12.5 });
    expect(locateQuote("ice THUGS raiding our neighborhoods", segments, "")?.at).toBe(15);
    expect(locateQuote("deport them all", segments, "")).toBeNull();
    expect(locateQuote("walkout", [], "PALY Students Walkout to Protest ICE")).toEqual({ text: "walkout", at: null });
  });
});

describe("parseLeanStoryReply", () => {
  const reply = (extra: Record<string, unknown>) =>
    JSON.stringify({
      relevance: "partisan_issue",
      opinion: false,
      issues: ["immigration enforcement"],
      position: { score: -1, quotes: ["Students walked out today to protest"] },
      language: { score: -2, terms: [{ quote: "ICE thugs", side: "left", neutral: "immigration agents" }] },
      sourcing: { score: -5, sources: [{ role: "student", side: "left", seconds: 30 }] },
      flags: [{ kind: "opinion_as_fact", quote: "a quote that isn't there" }],
      omission: null,
      confidence: "high",
      summary: "A walkout.",
      ...extra
    });

  it("keeps verified quotes, clamps scores and drops quotes that aren't in the transcript", () => {
    const parsed = parseLeanStoryReply(reply({}), { segments, title: "Walkout" });
    expect(parsed).toMatchObject({ position: -1, language: -2, sourcing: -2, confidence: "high", transcript: true, droppedQuotes: 1 });
    expect(parsed.loadedTerms[0]).toEqual({ quote: { text: "ICE thugs", at: 15 }, side: "left", neutral: "immigration agents" });
    expect(parsed.flags).toEqual([]);
    expect(storyLean(parsed)).toBe(-5);
  });

  it("zeroes a score whose quotes were all made up", () => {
    const parsed = parseLeanStoryReply(reply({ position: { score: 2, quotes: ["nothing like this was said"] } }), { segments, title: "Walkout" });
    expect(parsed.position).toBe(0);
  });

  it("is low confidence without a transcript", () => {
    const parsed = parseLeanStoryReply(reply({ position: { score: 0, quotes: [] }, language: { score: 0, terms: [] } }), { segments: [], title: "Walkout" });
    expect(parsed.confidence).toBe("low");
  });

  it("throws on a reply that isn't JSON", () => {
    expect(() => parseLeanStoryReply("I can't", { segments, title: "x" })).toThrow(/expected JSON/);
  });

  it("tells the model what kind of piece it is and gives it the transcript", () => {
    const { user } = buildLeanStoryMessages({ title: "Pay teachers fairly", date: "May 2026", opinion: true, transcript: "[0:00] Hi" });
    expect(user).toContain("Published as commentary or opinion.");
    expect(user).toContain("[0:00] Hi");
  });
});

describe("screen", () => {
  it("maps the reply back to story keys and skips unknown numbers", () => {
    const stories = [{ key: "a", title: "Football", text: "Football" }, { key: "b", title: "ICE walkout", text: "ICE walkout" }];
    const results = parseLeanScreenReply('{"stories":[{"n":2,"relevance":"Partisan_Issue","opinion":false},{"n":9,"relevance":"none"}]}', stories);
    expect([...results]).toEqual([["b", { relevance: "partisan_issue", opinion: false }]]);
  });
});

describe("combineLeanRuns", () => {
  it("keeps the median run and lowers confidence when runs disagree", () => {
    const runs = [-4, -1, 0].map((position) => reading({ position: Math.max(-2, position), language: position < -2 ? -2 : 0 }));
    const combined = combineLeanRuns(runs);
    expect(storyLean(combined)).toBe(-1);
    expect(combined.confidence).toBe("low");
    expect(combineLeanRuns([reading({ position: 1 }), reading({ position: 1 }), reading({ position: 2 })]).confidence).toBe("medium");
  });

  it("follows the majority on whether the story is partisan at all", () => {
    const local = reading({ relevance: "local_civic" });
    expect(combineLeanRuns([local, local, reading({ position: 2 })]).relevance).toBe("local_civic");
  });
});

describe("report", () => {
  const entry = (id: string, lean: number, extra: Partial<LeanStoryReading> = {}): LeanEntry => ({
    id, title: `Story ${id}`, url: null, storyDate: "2026-10-01T19:00:00.000Z", source: "website", groups: ["elections"], videoId: "v",
    reading: reading({ position: Math.max(-2, Math.min(2, lean)), issues: ["immigration enforcement"], sources: [{ role: "student", side: "left", seconds: 10 }], ...extra })
  });

  it("doesn't rate fewer than the minimum, and scores with a stable interval", () => {
    expect(scoreBucket([{ lean: -1, confidence: "high" }]).confidence).toBe("not_rated");
    const points = Array.from({ length: 16 }, (_, index) => ({ lean: index % 2 ? 0 : -1, confidence: "high" as const }));
    const bucket = scoreBucket(points);
    expect(bucket).toMatchObject({ count: 16, score: -0.5, label: "Center", confidence: "medium" });
    expect(bucket.low!).toBeLessThanOrEqual(-0.5);
    expect(bucket.high!).toBeGreaterThanOrEqual(-0.5);
    expect(scoreBucket(points)).toEqual(bucket);
  });

  it("scores news and commentary apart, ignores apolitical stories, and lists one-sided issues", () => {
    const entries = [
      ...Array.from({ length: LEAN_MIN_RATED }, (_, index) => entry(`n${index}`, -1)),
      entry("op", 2, { opinion: true }),
      { ...entry("sports", 0), groups: ["football"], reading: screenOnlyReading({ relevance: "none", opinion: false }) }
    ];
    const report = buildLeanReport(entries, new Date("2025-08-01T07:00:00Z"), new Date("2026-11-28T00:00:00Z"));
    expect(report.news).toMatchObject({ count: LEAN_MIN_RATED, score: -1, label: "Lean Left", confidence: "low" });
    expect(report.commentary.confidence).toBe("not_rated");
    expect(report.totals).toMatchObject({ stories: 7, relevance: { none: 1, local_civic: 0, partisan_issue: 6 } });
    expect(report.oneSided).toEqual([{ issue: "immigration enforcement", side: "left", stories: 6 }]);
    expect(report.evidence[0].id).toBe("op");
    expect(report.topicMix.map((row) => row.area)).toEqual(["world", "sports"]);
  });
});

describe("calibration fixes", () => {
  it("doesn't let unquoted one-sided sourcing carry a story past Lean", () => {
    expect(sourcingScore(-2, 4, 0, 0)).toBe(-1);
    expect(sourcingScore(-2, 4, -1, 0)).toBe(-2);
    expect(sourcingScore(2, 0, 1, 1)).toBe(0);
  });

  it("caps an event-coverage reading (sources only) at Lean Left", () => {
    const reply = JSON.stringify({
      relevance: "partisan_issue", opinion: false, issues: ["immigration enforcement"],
      position: { score: 0, quotes: [] }, language: { score: 0, terms: [] },
      sourcing: { score: -2, sources: [{ role: "student", side: "left", seconds: 30 }, { role: "student", side: "left", seconds: 20 }] },
      flags: [], omission: null, confidence: "medium", summary: "A walkout."
    });
    expect(storyLean(parseLeanStoryReply(reply, { segments, title: "Walkout" }))).toBe(-1);
  });

  it("reports how the stories spread, not just the average", () => {
    const bucket = scoreBucket([...Array(6)].map(() => ({ lean: 0, confidence: "medium" as const })).concat([-4, -2, -2].map((lean) => ({ lean, confidence: "medium" as const }))));
    expect(bucket.sides).toEqual({ left: 3, center: 6, right: 0 });
    expect(bucket.spread[6]).toBe(6);
    expect(bucket.spread[2]).toBe(1);
    expect(bucket.spread).toHaveLength(13);
  });
});

describe("story choice", () => {
  it("reads the side whose concerns a partisan story centers, and drops it for others", () => {
    const base = { relevance: "partisan_issue", opinion: false, issues: ["immigration enforcement"], position: { score: 0, quotes: [] },
      language: { score: 0, terms: [] }, sourcing: { score: 0, sources: [] }, flags: [], omission: null, confidence: "medium", summary: "" };
    const left = parseLeanStoryReply(JSON.stringify({ ...base, selection: { side: "Left", reason: "Centers protesters." } }), { segments, title: "x" });
    expect(left.selection).toEqual({ side: "left", reason: "Centers protesters." });
    expect(storyLean(left)).toBe(0);
    const civic = parseLeanStoryReply(JSON.stringify({ ...base, relevance: "local_civic", selection: { side: "left", reason: "" } }), { segments, title: "x" });
    expect(civic.selection.side).toBe("neither");
  });

  it("takes the majority side across runs", () => {
    const run = (side: "left" | "right") => reading({ selection: { side, reason: side } });
    expect(combineLeanRuns([run("left"), run("right"), run("left")]).selection.side).toBe("left");
  });

  it("calls coverage lopsided at 4+ sided stories with 75% on one side", () => {
    const entry = (id: string, side: "left" | "right" | "both" | "neither") => ({ id, title: id, reading: reading({ issues: [`issue ${side}`], selection: { side, reason: "" } }) });
    const lopsided = summarizeSelection([entry("a", "left"), entry("b", "left"), entry("c", "left"), entry("d", "right"), entry("e", "neither")]);
    expect(lopsided).toMatchObject({ left: 3, right: 1, neither: 1, lopsided: "left" });
    expect(lopsided.issues[0]).toEqual({ issue: "issue left", side: "left", stories: 3 });
    expect(summarizeSelection([entry("a", "left"), entry("b", "left"), entry("c", "right"), entry("d", "right")]).lopsided).toBeNull();
    expect(summarizeSelection([entry("a", "left"), entry("b", "left"), entry("c", "left")]).lopsided).toBeNull();
  });
});
