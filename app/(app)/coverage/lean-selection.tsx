import { StatusTag } from "@/components/kit/status-tag";
import { LEAN_LOPSIDED_MIN, type LeanSelection } from "@/src/lib/coverage-lean-report";
import { cn } from "@/src/lib/utils";

const PARTS = [
  { key: "left", name: "Left-leaning concerns", fill: "bg-[var(--brand-green)]/70" },
  { key: "both", name: "Both sides", fill: "bg-[var(--ink-4)]" },
  { key: "right", name: "Right-leaning concerns", fill: "bg-[var(--brand-green)]/35" },
  { key: "neither", name: "No side's agenda", fill: "bg-[var(--ink-3)]" }
] as const;

function headline(selection: LeanSelection) {
  if (selection.lopsided === "left") return "Mostly left-leaning topics";
  if (selection.lopsided === "right") return "Mostly right-leaning topics";
  if (selection.left + selection.right < LEAN_LOPSIDED_MIN) return "Too few to call";
  return "Balanced topics";
}

/**
 * Story choice (AllSides' "bias by story choice"): whose concerns the political stories centered.
 * Separate from the lean scores, which only measure how each story was told.
 */
export function LeanStoryChoice({ selection }: { selection: LeanSelection | undefined }) {
  // Reports from before story choice was read have none.
  if (!selection) return null;
  const total = selection.left + selection.right + selection.both + selection.neither;
  const other = selection.lopsided === "left" ? "right" : "left";
  const tag = selection.lopsided ? (
    <StatusTag tone="warning">Lopsided</StatusTag>
  ) : selection.left + selection.right >= LEAN_LOPSIDED_MIN ? (
    <StatusTag tone="success">Balanced</StatusTag>
  ) : (
    <StatusTag tone="neutral">Not rated</StatusTag>
  );
  return (
    <section aria-label="Story choice" className="min-w-0 space-y-3 rounded-md border border-border bg-card p-4 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-foreground">Story choice</h3>
        {tag}
      </div>
      <p className="text-3xl font-semibold tracking-[-0.02em] text-foreground">{headline(selection)}</p>
      {total ? (
        <div className="flex h-3 overflow-hidden rounded-sm" aria-hidden>
          {PARTS.map((part) => (selection[part.key] ? <span key={part.key} className={part.fill} style={{ width: `${(selection[part.key] / total) * 100}%` }} /> : null))}
        </div>
      ) : null}
      <ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-[13px] text-[var(--ink-text)]">
        {PARTS.map((part) => (
          <li key={part.key} className="flex items-center gap-1.5">
            <span aria-hidden className={cn("inline-block h-2.5 w-3 shrink-0 rounded-sm", part.fill)} />
            <span className="truncate">{part.name}</span>
            <span className="ml-auto font-mono tabular-nums text-foreground">{selection[part.key]}</span>
          </li>
        ))}
      </ul>
      <p className="text-[13px] leading-snug text-muted-foreground">
        {selection.lopsided
          ? `${selection[selection.lopsided]} of ${total} political stories centered a ${selection.lopsided}-leaning concern and ${selection[other]} a ${other}-leaning one. Each Ideas set now suggests one story that brings in the other side's concerns, reported straight.`
          : "Whose concerns the political stories put front and center. Not part of the lean scores: picking a topic isn't taking a side."}
      </p>
      {selection.issues.length ? (
        <ul className="flex flex-wrap gap-1.5">
          {selection.issues.slice(0, 8).map((issue) => (
            <li key={`${issue.side}-${issue.issue}`}>
              <StatusTag tone="neutral" wrap>
                {issue.issue} · {issue.side}
              </StatusTag>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
