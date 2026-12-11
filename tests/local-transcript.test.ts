import { describe, expect, it } from "vitest";
import { mixToMono, segmentsFromChunks, transcriptText } from "@/src/lib/local-transcript";

describe("segmentsFromChunks", () => {
  it("keeps timed speech, trimmed", () => {
    expect(
      segmentsFromChunks([
        { timestamp: [0, 2.5], text: " Welcome back to InFocus." },
        { timestamp: [2.5, 6], text: " Today we look at the garden. " }
      ])
    ).toEqual([
      { start: 0, end: 2.5, text: "Welcome back to InFocus." },
      { start: 2.5, end: 6, text: "Today we look at the garden." }
    ]);
  });

  it("drops empty and bracketed non-speech chunks", () => {
    expect(
      segmentsFromChunks([
        { timestamp: [0, 3], text: " [BLANK_AUDIO]" },
        { timestamp: [3, 4], text: " (music)" },
        { timestamp: [4, 5], text: "   " },
        { timestamp: [5, 7], text: " Hi." }
      ])
    ).toEqual([{ start: 5, end: 7, text: "Hi." }]);
  });

  it("starts a chunk with no start time where the last one ended", () => {
    expect(
      segmentsFromChunks([
        { timestamp: [0, 4], text: "One." },
        { timestamp: [null, null], text: "Two." }
      ])
    ).toEqual([
      { start: 0, end: 4, text: "One." },
      { start: 4, end: null, text: "Two." }
    ]);
  });
});

describe("transcriptText", () => {
  it("prefixes each line with its timecode", () => {
    expect(
      transcriptText([
        { start: 0, end: 1, text: "A" },
        { start: 75, end: null, text: "B" }
      ])
    ).toBe("[00:00:00] A\n[00:01:15] B");
  });
});

describe("mixToMono", () => {
  it("returns a single channel as-is and averages several", () => {
    const one = new Float32Array([0.5, -0.5]);
    expect(mixToMono([one])).toBe(one);
    expect(Array.from(mixToMono([new Float32Array([1, 0]), new Float32Array([0, 1])]))).toEqual([0.5, 0.5]);
  });
});
