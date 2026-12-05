import { describe, expect, it } from "vitest";
import { answersSchema } from "@/src/lib/applications/answers";
import {
  AI_DETECTION_MIN_WORDS,
  aiDetectionTone,
  detectableAnswers,
  parseAiDetection,
  positionAnswerKey
} from "@/src/lib/applications/ai-detection";

const words = (count: number) => Array.from({ length: count }, (_, index) => `word${index}`).join(" ");

const producerConfig = { kind: "producer" as const, positions: [] };
const managerConfig = {
  kind: "manager" as const,
  positions: [
    { key: "social", title: "Social media", summary: "", duties: [], questions: [{ prompt: "Why?", maxWords: 300 }, { prompt: "How?", maxWords: 300 }], asksAvailability: false },
    { key: "web", title: "Website", summary: "", duties: [], questions: [{ prompt: "Why web?", maxWords: 300 }], asksAvailability: false }
  ]
};

describe("detectableAnswers", () => {
  it("keeps only answers over the word floor", () => {
    const answers = answersSchema.parse({
      answer1: words(AI_DETECTION_MIN_WORDS + 1),
      answer2: words(AI_DETECTION_MIN_WORDS),
      cutSummary: words(150),
      airReason: "Short."
    });
    expect(detectableAnswers(answers, producerConfig).map((item) => item.key)).toEqual(["answer1", "cutSummary"]);
  });

  it("covers chosen positions' answers in manager rounds and nothing from the rough cut", () => {
    const answers = answersSchema.parse({
      firstChoice: "web",
      secondChoice: "none",
      positionAnswers: { web: [words(120)], social: [words(200), words(200)] },
      cutSummary: words(150)
    });
    expect(detectableAnswers(answers, managerConfig).map((item) => item.key)).toEqual([positionAnswerKey("web", 0)]);
  });
});

describe("parseAiDetection", () => {
  it("drops malformed entries and keeps good ones", () => {
    const parsed = parseAiDetection({
      answer1: { hash: "h", words: 120, fractionAi: 0.8, fractionAiAssisted: 0.1, fractionHuman: 0.1, headline: "AI Generated", checkedAt: "2026-12-05T00:00:00.000Z" },
      answer2: { hash: "h", error: "Pangram login failed.", checkedAt: "2026-12-05T00:00:00.000Z" },
      bad: { fractionAi: "lots" },
      worse: null
    });
    expect(Object.keys(parsed)).toEqual(["answer1", "answer2"]);
    expect(parsed.answer2?.error).toBe("Pangram login failed.");
  });

  it("returns an empty map for anything that isn't an object", () => {
    expect(parseAiDetection(null)).toEqual({});
    expect(parseAiDetection([1, 2])).toEqual({});
  });
});

describe("aiDetectionTone", () => {
  it("grades by the AI share", () => {
    expect(aiDetectionTone(0.9)).toBe("danger");
    expect(aiDetectionTone(0.3)).toBe("warning");
    expect(aiDetectionTone(0.05)).toBe("success");
  });
});
