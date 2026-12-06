import { A2_SLOTS } from "@/src/lib/teleprompter-template";

/**
 * The 7 PM bulletin refetch merges instead of replacing, so hand edits survive:
 * - a block that still matches one of tomorrow's announcements keeps its current (maybe edited) wording;
 * - a block that matches a submitted announcement not running tomorrow is stale, so it goes;
 * - a block that matches no submitted announcement was written by hand, so it stays (after the rest).
 * Camera and anchor lines are reassigned by position so they keep alternating.
 */

/** Share of the shorter text's words found in the other; reworded or relativized copies still match. */
const MATCH_THRESHOLD = 0.5;
const CAMERA_LINE = /^CAM \d+$/i;
const ROLE_LINE = /^[[{][A-Z -]+[\]}]$/;

function words(text: string) {
  return new Set(text.toLowerCase().match(/[a-z0-9]{3,}/g) ?? []);
}

function similarity(a: Set<string>, b: Set<string>) {
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const word of a) if (b.has(word)) shared += 1;
  return shared / Math.min(a.size, b.size);
}

type Block = { text: string; words: Set<string> };

/** Splits A2 into its header ("BULLETIN") and each announcement's text, camera and role lines dropped. */
export function parseBulletinBlocks(content: string): { header: string; blocks: Block[] } {
  const chunks = content.split(/\n\s*\n/).map((chunk) => chunk.trim()).filter(Boolean);
  const headerChunks: string[] = [];
  const blocks: Block[] = [];
  for (const chunk of chunks) {
    const lines = chunk.split("\n").map((line) => line.trim());
    const isBlock = lines.length > 0 && CAMERA_LINE.test(lines[0]);
    if (!isBlock) {
      if (blocks.length === 0) headerChunks.push(chunk);
      else blocks[blocks.length - 1].text += `\n\n${chunk}`;
      continue;
    }
    const body = lines.slice(ROLE_LINE.test(lines[1] ?? "") ? 2 : 1).join("\n").trim();
    if (body) blocks.push({ text: body, words: new Set() });
  }
  return { header: headerChunks.join("\n\n"), blocks: blocks.map((block) => ({ ...block, words: words(block.text) })) };
}

function bestMatch(target: Set<string>, candidates: Set<string>[]) {
  let best = -1;
  let bestScore = MATCH_THRESHOLD;
  candidates.forEach((candidate, index) => {
    const score = similarity(target, candidate);
    if (score >= bestScore) {
      best = index;
      bestScore = score;
    }
  });
  return best;
}

export function mergeBulletinContent(input: {
  current: string;
  /** Tomorrow's announcements, formatted, in bulletin order. */
  fresh: string[];
  /** Every submitted announcement (any date), to tell stale auto-filled blocks from hand-written ones. */
  known: string[];
  /** Header for A2 when the current one has none. */
  fallbackHeader?: string;
}): string {
  const { header, blocks } = parseBulletinBlocks(input.current);
  const freshWords = input.fresh.map(words);
  const knownWords = input.known.map(words);
  const keptFor = new Map<number, string>();
  const handWritten: string[] = [];

  for (const block of blocks) {
    const fresh = bestMatch(block.words, freshWords);
    if (fresh >= 0 && !keptFor.has(fresh)) {
      keptFor.set(fresh, block.text);
      continue;
    }
    if (fresh >= 0 || bestMatch(block.words, knownWords) >= 0) continue;
    handWritten.push(block.text);
  }

  const texts = [...input.fresh.map((text, index) => keptFor.get(index) ?? text.trim()), ...handWritten];
  const body = texts
    .map((text, index) => {
      const slot = A2_SLOTS[index % A2_SLOTS.length];
      return `${slot.camera}\n${slot.role}\n${text}`;
    })
    .join("\n\n");
  const top = header || input.fallbackHeader || "BULLETIN";
  return body ? `${top}\n\n${body}` : top;
}
