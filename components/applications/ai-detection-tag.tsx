import { StatusTag } from "@/components/kit/status-tag";
import { aiDetectionTone, type AiDetectionEntry } from "@/src/lib/applications/ai-detection";
import { formatPacific } from "@/src/lib/applications/format";

const percent = (value: number) => `${Math.round(value * 100)}%`;

/** Pangram's AI-writing score for one answer (reviewers only). Nothing when the answer wasn't scanned. */
export function AiDetectionTag({ entry }: { entry?: AiDetectionEntry }) {
  if (!entry) return null;
  if (entry.error !== undefined) {
    return (
      <StatusTag tone="muted" title={`Pangram check failed: ${entry.error}`}>
        AI check failed
      </StatusTag>
    );
  }
  const detail = [
    `Pangram: ${entry.headline}`,
    `${percent(entry.fractionAi)} AI, ${percent(entry.fractionAiAssisted)} AI-assisted, ${percent(entry.fractionHuman)} human`,
    `${entry.words} words, checked ${formatPacific(entry.checkedAt)}`
  ].join(" · ");
  return (
    <StatusTag tone={aiDetectionTone(entry.fractionAi)} title={detail} srLabel="Pangram AI score: ">
      {percent(entry.fractionAi)} AI
    </StatusTag>
  );
}
