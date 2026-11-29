import { ArrowUpRight } from "lucide-react";
import { StatusTag } from "@/components/kit/status-tag";
import { formatCoverageMonth } from "@/src/lib/coverage";
import { formatQuoteTime, leanLabel, type LeanQuote } from "@/src/lib/coverage-lean";
import type { LeanEvidence, LeanReport } from "@/src/lib/coverage-lean-report";
import { cn } from "@/src/lib/utils";
import { formatLean } from "./lean-meter";

const label = "text-[11px] font-medium uppercase tracking-[0.11em] text-muted-foreground";

export const SELECTION_LABELS = { left: "a left-leaning concern", right: "a right-leaning concern", both: "both sides' contest", neither: "no side's agenda" } as const;

const FLAG_LABELS: Record<string, string> = {
  opinion_as_fact: "Opinion stated as fact",
  sensationalism: "Sensationalism",
  spin: "Spin",
  subjective_adjectives: "Subjective adjectives",
  mind_reading: "Mind reading",
  unsubstantiated_claim: "Unsupported claim",
  mudslinging: "Mudslinging"
};

/** A link to the moment in the video when there's a timestamp. */
function quoteHref(videoId: string | null, quote: LeanQuote) {
  return videoId && quote.at !== null ? `https://www.youtube.com/watch?v=${videoId}&t=${Math.floor(quote.at)}s` : null;
}

function Quote({ videoId, quote }: { videoId: string | null; quote: LeanQuote }) {
  const href = quoteHref(videoId, quote);
  const time = formatQuoteTime(quote.at);
  return (
    <span className="text-sm leading-snug text-foreground">
      “{quote.text}”
      {time ? (
        href ? (
          <a href={href} target="_blank" rel="noopener noreferrer" className="ml-1.5 font-mono text-xs tabular-nums text-[var(--brand-green)] underline-offset-2 hover:underline">
            {time}
            <span className="sr-only"> (opens the video at this moment)</span>
          </a>
        ) : (
          <span className="ml-1.5 font-mono text-xs tabular-nums text-muted-foreground">{time}</span>
        )
      ) : null}
    </span>
  );
}

function SubScore({ name, value }: { name: string; value: number }) {
  return (
    <div>
      <dt className={label}>{name}</dt>
      <dd className="mt-0.5 font-mono text-sm tabular-nums text-foreground">{formatLean(value)}</dd>
    </div>
  );
}

function EvidenceItem({ story }: { story: LeanEvidence }) {
  const sides = story.sourceSides;
  return (
    <li className="space-y-3 py-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          {story.url ? (
            <a href={story.url} target="_blank" rel="noopener noreferrer" className="group inline-flex items-start gap-1 text-[15px] font-medium leading-snug text-foreground">
              <span className="underline-offset-2 group-hover:underline">{story.title}</span>
              <ArrowUpRight className="mt-1 h-3.5 w-3.5 shrink-0 text-[var(--brand-green)]" aria-hidden />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          ) : (
            <span className="text-[15px] font-medium text-foreground">{story.title}</span>
          )}
          <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            <span className="font-mono tabular-nums">{formatCoverageMonth(story.storyDate)}</span>
            <span>· {story.opinion ? "Commentary" : "News"}</span>
            {story.issues.length ? <span>· {story.issues.join(", ")}</span> : null}
            {!story.transcript ? <StatusTag tone="muted" size="sm">Title only</StatusTag> : null}
            {story.confidence === "low" ? <StatusTag tone="muted" size="sm">Low confidence</StatusTag> : null}
          </p>
        </div>
        <p className="shrink-0 text-right">
          <span className="block text-sm font-semibold text-foreground">{leanLabel(story.lean)}</span>
          <span className="font-mono text-xs tabular-nums text-muted-foreground">{formatLean(story.lean)}</span>
        </p>
      </div>
      {story.summary ? <p className="max-w-[70ch] text-sm leading-relaxed text-[var(--ink-text)]">{story.summary}</p> : null}
      <dl className="grid max-w-md grid-cols-4 gap-3">
        <SubScore name="Position" value={story.position} />
        <SubScore name="Language" value={story.language} />
        <SubScore name="Sourcing" value={story.sourcing} />
        <div>
          <dt className={label}>Sources</dt>
          <dd className="mt-0.5 font-mono text-xs tabular-nums text-foreground" title="Left · neutral · right">
            {sides.left}·{sides.neutral}·{sides.right}
          </dd>
        </div>
      </dl>
      {story.positionQuotes.length || story.loadedTerms.length ? (
        <ul className="space-y-1.5 border-l border-border pl-3">
          {story.positionQuotes.map((quote) => (
            <li key={`p-${quote.text}`}><Quote videoId={story.videoId} quote={quote} /></li>
          ))}
          {story.loadedTerms.map((term) => (
            <li key={`t-${term.quote.text}`}>
              <Quote videoId={story.videoId} quote={term.quote} />
              <span className="block text-xs text-muted-foreground">
                Loaded term{term.side === "left" || term.side === "right" ? ` (used on the ${term.side})` : ""}
                {term.neutral ? `. Neutral: “${term.neutral}”` : ""}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {story.selection.side !== "neither" ? (
        <p className="text-xs text-muted-foreground">
          <span className="font-medium text-[var(--ink-text)]">Story choice: {SELECTION_LABELS[story.selection.side]}.</span>
          {story.selection.reason ? ` ${story.selection.reason}` : ""}
        </p>
      ) : null}
      {story.omission ? <p className="text-xs text-muted-foreground">Possibly missing (low confidence): {story.omission}</p> : null}
    </li>
  );
}

export function LeanEvidenceList({ evidence }: { evidence: LeanEvidence[] }) {
  return (
    <section aria-labelledby="lean-evidence-title" className="rounded-md border border-border bg-card px-4 md:px-5">
      <div className="border-b border-border py-3">
        <h3 id="lean-evidence-title" className="text-base font-semibold text-foreground">Stories that touched a partisan issue</h3>
        <p className="mt-0.5 text-[13px] text-muted-foreground">Strongest lean first. Every score comes from the quotes under it, checked word for word against the transcript.</p>
      </div>
      {evidence.length ? (
        <ol className="divide-y divide-border">{evidence.map((story) => <EvidenceItem key={story.id} story={story} />)}</ol>
      ) : (
        <p className="py-4 text-sm text-[var(--ink-text)]">None in this range.</p>
      )}
    </section>
  );
}

/** Topic choice, shown but never scored. */
export function LeanCoverageMix({ report }: { report: LeanReport }) {
  const { relevance, stories } = { relevance: report.totals.relevance, stories: report.totals.stories };
  const parts = [
    { key: "none", name: "No political issue", count: relevance.none, fill: "bg-[var(--ink-3)]" },
    { key: "local_civic", name: "Local civic", count: relevance.local_civic, fill: "bg-[var(--ink-4)]" },
    { key: "partisan_issue", name: "Partisan issue", count: relevance.partisan_issue, fill: "bg-[var(--brand-green)]/60" }
  ];
  return (
    <section aria-labelledby="lean-mix-title" className="space-y-4 rounded-md border border-border bg-card p-4 md:p-5">
      <div>
        <h3 id="lean-mix-title" className="text-base font-semibold text-foreground">What the coverage was about</h3>
        <p className="mt-0.5 text-[13px] text-muted-foreground">Picking a topic isn&rsquo;t taking a side, so this part isn&rsquo;t scored.</p>
      </div>
      <div className="flex h-3 overflow-hidden rounded-sm" aria-hidden>
        {parts.map((part) => (part.count ? <span key={part.key} className={part.fill} style={{ width: `${(part.count / Math.max(1, stories)) * 100}%` }} /> : null))}
      </div>
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-[var(--ink-text)]">
        {parts.map((part) => (
          <li key={part.key} className="flex items-center gap-1.5">
            <span aria-hidden className={cn("inline-block h-2.5 w-3 rounded-sm", part.fill)} />
            {part.name} <span className="font-mono tabular-nums text-foreground">{part.count}</span>
          </li>
        ))}
      </ul>
      <table className="w-full text-sm">
        <thead>
          <tr className={label}>
            <th className="pb-1.5 text-left font-medium">Area</th>
            <th className="pb-1.5 text-right font-medium">Stories</th>
            <th className="pb-1.5 text-right font-medium">Partisan</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {report.topicMix.map((row) => (
            <tr key={row.area}>
              <td className="py-1.5 text-foreground">{row.label}</td>
              <td className="py-1.5 text-right font-mono tabular-nums">{row.stories}</td>
              <td className="py-1.5 text-right font-mono tabular-nums text-muted-foreground">{row.partisan || "–"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {report.oneSided.length ? (
        <div>
          <h4 className={label}>Only one side quoted</h4>
          <ul className="mt-1.5 space-y-1 text-sm text-foreground">
            {report.oneSided.map((issue) => (
              <li key={issue.issue}>
                {issue.issue} <span className="text-muted-foreground">· only {issue.side}-leaning sources · {issue.stories} {issue.stories === 1 ? "story" : "stories"}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

/** Craft problems in any story, apart from lean. Often the most useful part for reporters. */
export function LeanCraftNotes({ craft }: { craft: LeanReport["craft"] }) {
  if (!craft.length) return null;
  return (
    <section aria-labelledby="lean-craft-title" className="space-y-3 rounded-md border border-border bg-card p-4 md:p-5">
      <div>
        <h3 id="lean-craft-title" className="text-base font-semibold text-foreground">Craft notes</h3>
        <p className="mt-0.5 text-[13px] text-muted-foreground">Not part of the lean score: places the writing slipped from reporting into opinion or hype.</p>
      </div>
      <ul className="space-y-3">
        {craft.map((note, index) => (
          <li key={`${note.id}-${index}`} className="space-y-0.5">
            <p className="text-xs text-muted-foreground">
              <span className="font-medium text-[var(--ink-text)]">{FLAG_LABELS[note.kind] ?? note.kind}</span> · {note.title}
            </p>
            <Quote videoId={note.videoId} quote={note.quote} />
          </li>
        ))}
      </ul>
    </section>
  );
}
