import { describe, expect, it } from "vitest";
import {
  createTypingRecorder,
  editSize,
  isPasteInput,
  parseTypingLog,
  typingBatchEntry,
  typingBatchSchema,
  typingKind,
  type TypingBatch,
  type TypingEvent
} from "@/src/lib/applications/typing-log";
import { summarizeTyping } from "@/src/lib/applications/typing-summary";

const START = Date.UTC(2027, 1, 1, 20);
const batch = (events: TypingEvent[], extra: Partial<TypingBatch> = {}): TypingBatch => ({ session: "session-one", from: 0, start: START, events, ...extra });

/** `chars` keys typed one by one; `gap(i)` ms before each. */
function keys(chars: number, gap: (index: number) => number, from = { at: 0, length: 0 }): TypingEvent[] {
  let at = from.at;
  return Array.from({ length: chars }, (_, index): TypingEvent => {
    at += gap(index);
    return [at, 0, "t", 1, 0, from.length + index + 1];
  });
}
/** Uneven, human-looking gaps averaging about 250 ms. */
const human = (index: number) => [90, 140, 480, 120, 700, 160, 110, 200][index % 8]!;

describe("typing log", () => {
  it("measures an edit anywhere in the text", () => {
    expect(editSize("I like it", "I really like it")).toEqual({ added: 7, removed: 0 });
    expect(editSize("teh cat", "the cat")).toEqual({ added: 2, removed: 2 });
    expect(editSize("aaa", "aa")).toEqual({ added: 0, removed: 1 });
    expect(editSize("same", "same")).toEqual({ added: 0, removed: 0 });
  });

  it("sorts input types", () => {
    expect(typingKind("insertText")).toBe("t");
    expect(typingKind("deleteContentBackward")).toBe("d");
    expect(typingKind("insertReplacementText")).toBe("r");
    expect(typingKind("historyUndo")).toBe("u");
    expect(typingKind(undefined)).toBe("t");
    expect(isPasteInput("insertFromPaste")).toBe(true);
    expect(isPasteInput("insertFromDrop")).toBe(true);
    expect(isPasteInput("insertText")).toBe(false);
  });

  it("sends only what the server doesn't have, and resends after a failure under the same key", () => {
    let time = START;
    const recorder = createTypingRecorder("session-one", () => time);
    expect(recorder.pending()).toBeUndefined();
    time += 100;
    recorder.record(0, "t", 1, 0, 1);
    const first = recorder.pending()!;
    // Typed while the save is in flight, then the save fails: the retry covers both.
    recorder.record(0, "t", 1, 0, 2);
    const retry = recorder.pending()!;
    expect(retry.events).toHaveLength(2);
    expect(Object.keys(typingBatchEntry(retry))).toEqual(Object.keys(typingBatchEntry(first)));
    recorder.sent(first);
    expect(recorder.pending()).toMatchObject({ from: 1, events: [[100, 0, "t", 1, 0, 2]] });
  });

  it("rejects bad batches and drops malformed stored ones", () => {
    expect(typingBatchSchema.safeParse(batch([])).success).toBe(false);
    expect(typingBatchSchema.safeParse({ ...batch(keys(1, () => 1)), session: "../x" }).success).toBe(false);
    const good = batch(keys(2, () => 5));
    expect(parseTypingLog({ ...typingBatchEntry(good), junk: { a: 1 } })).toEqual([good]);
    expect(parseTypingLog(null)).toEqual([]);
  });
});

describe("typing summary", () => {
  it("is quiet for someone composing and revising", () => {
    const typed = keys(400, human);
    const last = typed[typed.length - 1]!;
    const deletes = Array.from({ length: 40 }, (_, index): TypingEvent => [last[0] + (index + 1) * 150, 0, "d", 0, 1, 399 - index]);
    const summary = summarizeTyping([batch([...typed, ...deletes])], 0, "x".repeat(360))!;
    expect(summary.flags).toEqual([]);
    expect(summary).toMatchObject({ recorded: true, typed: 400, deleted: 40, blockedPastes: 0 });
    expect(summary.visits).toHaveLength(1);
    expect(summary.points.length).toBeLessThanOrEqual(160);
  });

  it("flags copying straight through, robotic timing and speed", () => {
    const steady = summarizeTyping([batch(keys(400, () => 50))], 0, "x".repeat(400))!;
    expect(steady.wpm).toBeGreaterThan(200);
    expect(steady.flags.join("\n")).toMatch(/Unusually fast[^]*even timing[^]*Almost no revising/);
  });

  it("flags blocked pastes and text that arrives at once", () => {
    const summary = summarizeTyping([batch([[10, 0, "b", 600, 0, 0], [900, 0, "t", 300, 0, 300]])], 0, "x".repeat(300))!;
    expect(summary.blockedPastes).toBe(1);
    expect(summary.flags[0]).toBe("Tried to paste or drop text 1 time");
    expect(summary.flags[1]).toContain("300 characters went in all at once");
    expect(summary.moments.map((moment) => moment.type)).toEqual(["blocked", "inserted"]);
  });

  it("flags text the log can't account for, before, between and after edits", () => {
    const at = (event: TypingEvent[], length: number) => summarizeTyping([batch(event)], 0, "x".repeat(length))!.flags.join();
    expect(at([[10, 0, "t", 1, 0, 101]], 101)).toContain("100 characters appeared");
    expect(at([[10, 0, "t", 1, 0, 1], [20, 0, "t", 1, 0, 102]], 102)).toContain("100 characters appeared");
    expect(at([[10, 0, "t", 1, 0, 1]], 101)).toContain("100 characters appeared");
    expect(summarizeTyping([], 0, "Some answer")!.flags).toEqual(["No typing was recorded for this answer"]);
    expect(summarizeTyping([], 0, "")).toBeNull();
  });

  it("accepts a later visit that picks up the saved text, and keeps answers apart", () => {
    const later = batch(keys(20, human, { at: 0, length: 30 }), { session: "session-two", start: START + 3_600_000 });
    const summary = summarizeTyping([batch([...keys(30, human), [99_000, 1, "b", 50, 0, 0]]), later], 0, "x".repeat(50))!;
    expect(summary.flags).toEqual([]);
    expect(summary.visits).toHaveLength(2);
    expect(summary.longestPauseMs).toBeLessThan(1000);
  });
});
