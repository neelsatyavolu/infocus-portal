/** A piece of briefing text: plain, or a link written as [text](https://…). */
export type BriefingPart = { text: string; href?: string };

const LINK = /\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g;

/** Splits the briefing into plain text and links. Only http(s) links count; anything else stays plain. */
export function briefingParts(text: string): BriefingPart[] {
  const parts: BriefingPart[] = [];
  let last = 0;
  for (const match of text.matchAll(LINK)) {
    if (match.index > last) parts.push({ text: text.slice(last, match.index) });
    parts.push({ text: match[1]!, href: match[2]! });
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}
