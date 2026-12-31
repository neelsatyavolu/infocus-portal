import { z } from "zod";

/**
 * The typing log for the producer short answers (Application.typingLog): when each edit happened and
 * how many characters it added or removed, never which keys. The browser records it and sends it with
 * the draft's autosave; reviewers see the summary (typing-summary.ts), applicants never get it back.
 */

/**
 * t typed (also dictation and phone keyboards) · d deleted · r autocorrect or spellcheck ·
 * c fix from the built-in checker · u undo or redo · b blocked paste or drop (added = its size)
 */
export const TYPING_KINDS = ["t", "d", "r", "c", "u", "b"] as const;
export type TypingKind = (typeof TYPING_KINDS)[number];

const count = z.number().int().min(0).max(10_000_000);

/** [ms since the session started, answer index, kind, chars added, chars removed, answer length after] */
const eventSchema = z.tuple([z.number().int().min(0), z.number().int().min(0).max(2), z.enum(TYPING_KINDS), count, count, count]);
export type TypingEvent = z.infer<typeof eventSchema>;

export const MAX_BATCH_EVENTS = 5000;

/** One autosave's new events. `from` is the index of its first event within the session (one page load). */
export const typingBatchSchema = z.object({
  session: z.string().regex(/^[a-z0-9-]{8,40}$/),
  from: z.number().int().min(0).max(1_000_000),
  /** When the session started, epoch ms. */
  start: z.number().int().min(0).max(8_640_000_000_000_000),
  events: z.array(eventSchema).min(1).max(MAX_BATCH_EVENTS)
});
export type TypingBatch = z.infer<typeof typingBatchSchema>;

/** A resent batch keeps its key, so a retry after a lost response replaces it instead of repeating it. */
export function typingBatchEntry(batch: TypingBatch) {
  return { [`${batch.session}.${batch.from}`]: batch };
}

/** Application.typingLog as batches in order, with anything malformed dropped. */
export function parseTypingLog(value: unknown): TypingBatch[] {
  if (!value || typeof value !== "object" || Array.isArray(value)) return [];
  return Object.values(value)
    .flatMap((raw) => {
      const parsed = typingBatchSchema.safeParse(raw);
      return parsed.success ? [parsed.data] : [];
    })
    .sort((a, b) => a.start - b.start || a.session.localeCompare(b.session) || a.from - b.from);
}

/** How many characters an edit added and removed: whatever is between the shared start and end. */
export function editSize(before: string, after: string) {
  const shortest = Math.min(before.length, after.length);
  let head = 0;
  while (head < shortest && before[head] === after[head]) head += 1;
  let tail = 0;
  while (tail < shortest - head && before[before.length - 1 - tail] === after[after.length - 1 - tail]) tail += 1;
  return { added: after.length - head - tail, removed: before.length - head - tail };
}

/** The kind for an input event's inputType. Unknown types count as typing, so nothing goes unlogged. */
export function typingKind(inputType: string | undefined): TypingKind {
  if (inputType?.startsWith("delete")) return "d";
  if (inputType?.startsWith("history")) return "u";
  if (inputType === "insertReplacementText") return "r";
  return "t";
}

/** Input types that put clipboard or dragged text into the box. */
export function isPasteInput(inputType: string) {
  return /^insertFrom(Paste|Drop|Yank)/.test(inputType);
}

export type TypingRecorder = ReturnType<typeof createTypingRecorder>;

/** Collects one page load's events and hands out the ones the server doesn't have yet. */
export function createTypingRecorder(session: string = crypto.randomUUID(), now: () => number = Date.now) {
  const start = now();
  let from = 0;
  let unsent: TypingEvent[] = [];
  return {
    record(answer: number, kind: TypingKind, added: number, removed: number, length: number) {
      unsent = [...unsent, [Math.max(0, now() - start), answer, kind, added, removed, length]];
    },
    pending(): TypingBatch | undefined {
      return unsent.length ? { session, from, start, events: unsent.slice(0, MAX_BATCH_EVENTS) } : undefined;
    },
    /** Call once the server has stored a batch. */
    sent(batch: TypingBatch | undefined) {
      if (!batch) return;
      from += batch.events.length;
      unsent = unsent.slice(batch.events.length);
    }
  };
}
