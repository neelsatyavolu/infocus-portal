import { describe, expect, it } from "vitest";
import { EMPTY_ANSWERS, type ApplicationAnswers } from "@/src/lib/applications/answers";
import { interviewGuide, interviewMinutes, parseInterviewAnswers, parseInterviewReply } from "@/src/lib/applications/interview";

const filled: ApplicationAnswers = {
  ...EMPTY_ANSWERS,
  currentRole: "Reporter",
  years: "2",
  commitments: "Soccer",
  hours: "5–10",
  skills: ["Camera", "Audio"],
  customSkills: ["Color grading"],
  enrollingNextYear: "maybe",
  answer1: "We should run pitch meetings every Monday so reporters get feedback before they film anything at all this year.",
  answer2: "Our show graphics broke live.",
  airDecision: "Air after fixes"
};

describe("interview guide", () => {
  it("stays between 10 and 15 minutes for full and empty applications", () => {
    for (const answers of [filled, EMPTY_ANSWERS, { ...filled, enrollingNextYear: "yes" as const }]) {
      const minutes = interviewMinutes(interviewGuide(answers));
      expect(minutes).toBeGreaterThanOrEqual(10);
      expect(minutes).toBeLessThanOrEqual(15);
    }
  });

  it("points back at the applicant's own answers", () => {
    const text = interviewGuide(filled).map((q) => q.question).join("\n");
    expect(text).toContain("You listed Soccer (about 5–10 hours a week)");
    expect(text).toContain('"We should run pitch meetings every Monday so reporters get feedback before they film anything at all this…"');
    expect(text).toContain('"Our show graphics broke live."');
    expect(text).toContain('you said "Air after fixes"');
    expect(text).toContain("Camera, Audio and Color grading");
  });

  it("has no enrolling question", () => {
    expect(interviewGuide(filled).map((q) => q.key)).not.toContain("enrolling");
  });
});

describe("interview transcript summaries", () => {
  const keys = interviewGuide(filled).map((q) => q.key);

  it("keeps guide keys, turns unknown keys into other questions, drops empty rows", () => {
    const reply = JSON.stringify({
      questions: [
        { key: "why", question: "Why producer?", summary: "Wants to help reporters." },
        { key: "made-up", question: "Favorite camera?", summary: "The FX3." },
        { key: "time", question: "", summary: "No question." },
        { key: "close", question: "Anything else?", summary: "" }
      ]
    });
    expect(parseInterviewReply(reply, keys)).toEqual([
      { key: "why", question: "Why producer?", summary: "Wants to help reporters." },
      { key: null, question: "Favorite camera?", summary: "The FX3." }
    ]);
  });

  it("rejects replies that aren't JSON or have no questions", () => {
    expect(() => parseInterviewReply("not json", keys)).toThrow();
    expect(() => parseInterviewReply("{}", keys)).toThrow();
  });

  it("reads stored answers and ignores junk", () => {
    expect(parseInterviewAnswers(null, keys)).toBeNull();
    expect(parseInterviewAnswers({ answers: [{ key: "why", question: "Q", summary: "A" }], model: "m", at: "t" }, keys)?.answers).toHaveLength(1);
  });
});
