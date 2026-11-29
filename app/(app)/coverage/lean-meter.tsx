import { StatusTag } from "@/components/kit/status-tag";
import type { LeanBucket } from "@/src/lib/coverage-lean-report";
import { cn } from "@/src/lib/utils";

/** AllSides' five bands on its -6..+6 meter. */
const BANDS = [
  { label: "Left", from: -6, to: -3 },
  { label: "Lean Left", from: -3, to: -1 },
  { label: "Center", from: -1, to: 1 },
  { label: "Lean Right", from: 1, to: 3 },
  { label: "Right", from: 3, to: 6 }
] as const;

const position = (score: number) => `${((Math.max(-6, Math.min(6, score)) + 6) / 12) * 100}%`;

export function formatLean(score: number) {
  const rounded = Math.round(score * 10) / 10;
  return `${rounded > 0 ? "+" : rounded < 0 ? "−" : ""}${Math.abs(rounded).toFixed(1)}`;
}

/**
 * The meter: five neutral bands (no party colors: DESIGN.md keeps red for the record dot), a bar
 * for the 90% interval and a dot for the score.
 */
export function LeanMeter({ bucket, label }: { bucket: LeanBucket; label: string }) {
  const rated = bucket.score !== null && bucket.low !== null && bucket.high !== null;
  return (
    <div
      role="img"
      aria-label={rated ? `${label}: ${bucket.label}, ${formatLean(bucket.score!)} on a scale from −6 (left) to +6 (right), likely between ${formatLean(bucket.low!)} and ${formatLean(bucket.high!)}.` : `${label}: not rated.`}
    >
      <div className="relative h-7">
        <div className="absolute inset-x-0 top-2 flex h-3 overflow-hidden rounded-sm">
          {BANDS.map((band, index) => (
            <span
              key={band.label}
              style={{ width: `${((band.to - band.from) / 12) * 100}%` }}
              className={cn("h-full", index === 2 ? "bg-[var(--ink-4)]" : index % 2 ? "bg-[var(--ink-3)]" : "bg-[var(--ink-2)]", index > 0 && "border-l border-border")}
            />
          ))}
        </div>
        {rated ? (
          <>
            <span
              className="absolute top-3 h-1 rounded-full bg-[var(--brand-green)]/45"
              style={{ left: position(bucket.low!), width: `calc(${position(bucket.high!)} - ${position(bucket.low!)})` }}
            />
            <span
              className="absolute top-0.5 h-6 w-1.5 -translate-x-1/2 rounded-full bg-[var(--brand-green)] outline outline-2 outline-[var(--card)]"
              style={{ left: position(bucket.score!) }}
            />
          </>
        ) : null}
      </div>
      <div aria-hidden className="mt-1 flex text-[10px] font-medium uppercase tracking-[0.11em] text-muted-foreground">
        {BANDS.map((band) => (
          <span key={band.label} style={{ width: `${((band.to - band.from) / 12) * 100}%` }} className="truncate text-center">
            {band.label}
          </span>
        ))}
      </div>
    </div>
  );
}

/**
 * How the stories behind the score are spread on the same -6..+6 scale: a mean of a few left
 * stories and many center ones reads as Lean Left, and this shows that's what happened.
 */
function LeanSpread({ bucket }: { bucket: LeanBucket }) {
  // Older reports (before the spread was saved) have none.
  if (!bucket.spread || !bucket.sides) return null;
  const most = Math.max(1, ...bucket.spread);
  const { left, center, right } = bucket.sides;
  return (
    <div>
      <div aria-hidden className="flex h-8 items-end gap-px">
        {bucket.spread.map((count, index) => (
          <span key={index} className="flex h-full flex-1 flex-col justify-end" title={`${formatLean(index - 6)}: ${count}`}>
            {count ? <span className="block rounded-t-sm bg-[var(--brand-green)]/55" style={{ height: `${(count / most) * 100}%` }} /> : null}
          </span>
        ))}
      </div>
      <p className="mt-1.5 text-[13px] text-[var(--ink-text)]">
        <span className="font-mono tabular-nums text-foreground">{left}</span> lean left ·{" "}
        <span className="font-mono tabular-nums text-foreground">{center}</span> center ·{" "}
        <span className="font-mono tabular-nums text-foreground">{right}</span> lean right
      </p>
    </div>
  );
}

const CONFIDENCE_LABEL = { low: "Low confidence", medium: "Medium confidence", not_rated: "Not rated" } as const;

/** News or Commentary: the label, the number, the confidence and how many stories it rests on. */
export function LeanScore({ title, bucket, note }: { title: string; bucket: LeanBucket; note: string }) {
  return (
    <section aria-label={title} className="min-w-0 space-y-3 rounded-md border border-border bg-card p-4 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        <StatusTag tone={bucket.confidence === "medium" ? "success" : "neutral"}>{CONFIDENCE_LABEL[bucket.confidence]}</StatusTag>
      </div>
      {bucket.score !== null ? (
        <p className="flex items-baseline gap-3">
          <span className="text-3xl font-semibold tracking-[-0.02em] text-foreground">{bucket.label}</span>
          <span className="font-mono text-lg tabular-nums text-[var(--ink-text)]">{formatLean(bucket.score)}</span>
        </p>
      ) : (
        <p className="text-lg font-semibold text-foreground">Not enough political coverage to rate</p>
      )}
      <LeanMeter bucket={bucket} label={title} />
      {bucket.count ? <LeanSpread bucket={bucket} /> : null}
      <p className="text-[13px] leading-snug text-muted-foreground">
        {note}
        {bucket.low !== null && bucket.high !== null ? ` Likely between ${formatLean(bucket.low)} and ${formatLean(bucket.high)}.` : ""}
      </p>
    </section>
  );
}
