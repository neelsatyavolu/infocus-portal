import { Disclosure } from "@/components/kit/disclosure";
import { StatusTag } from "@/components/kit/status-tag";
import { formatPacific } from "@/src/lib/applications/format";
import type { TypingSummary } from "@/src/lib/applications/typing-summary";

function duration(ms: number) {
  const seconds = Math.round(ms / 1000);
  if (seconds < 60) return `${seconds} s`;
  const minutes = Math.floor(seconds / 60);
  return minutes < 60 ? `${minutes} min ${seconds % 60} s` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

/** Beside an answer (reviewers only) when its typing log has something to look at. */
export function TypingTag({ typing }: { typing?: TypingSummary | null }) {
  if (!typing?.flags.length) return null;
  return (
    <StatusTag tone="warning" title={typing.flags.join(" · ")}>
      Check typing
    </StatusTag>
  );
}

/** One answer's typing log, folded: what stood out, the numbers, how the text grew, and each visit. */
export function TypingRecord({ typing }: { typing?: TypingSummary | null }) {
  if (!typing) return null;
  if (!typing.recorded) return <p className="text-[13px] text-muted-foreground print:hidden">{typing.flags[0]}</p>;
  const facts: [string, string][] = [
    ["Active typing", duration(typing.activeMs)],
    ["Speed", typing.wpm === null ? "Too short to tell" : `${typing.wpm} words a minute`],
    ["Typed / deleted", `${typing.typed.toLocaleString()} / ${typing.deleted.toLocaleString()} characters`],
    ["Longest pause", duration(typing.longestPauseMs)],
    ["Blocked pastes", String(typing.blockedPastes)],
    ["Corrections", `${typing.checkerFixes} from the checker, ${typing.corrections} autocorrect`]
  ];
  return (
    <Disclosure
      className="print:hidden"
      summary={`Typing record: ${duration(typing.activeMs)} active, ${typing.visits.length} visit${typing.visits.length === 1 ? "" : "s"}`}
    >
      <div className="space-y-4 rounded-lg bg-well p-4 text-[13px]">
        {typing.flags.length ? (
          <div className="space-y-1">
            <ul className="list-disc space-y-0.5 pl-5 text-sm">
              {typing.flags.map((flag) => (
                <li key={flag}>{flag}</li>
              ))}
            </ul>
            <p className="text-muted-foreground">These are reasons to ask about it, not proof of anything.</p>
          </div>
        ) : null}
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="mt-0.5 text-sm">{value}</dd>
            </div>
          ))}
        </dl>
        <GrowthChart typing={typing} />
        <ul className="space-y-1">
          {typing.visits.map((visit) => (
            <li key={visit.at} className="flex flex-wrap justify-between gap-x-4">
              <span>{formatPacific(visit.at)}</span>
              <span className="text-muted-foreground">
                {duration(visit.ms)} active, typed {visit.typed.toLocaleString()}, deleted {visit.deleted.toLocaleString()}, left at {visit.length.toLocaleString()} characters
              </span>
            </li>
          ))}
          {typing.moments.map((moment, index) => (
            <li key={index} className="flex flex-wrap justify-between gap-x-4">
              <span>{formatPacific(moment.at)}</span>
              <span className="text-warning">
                {moment.type === "blocked" ? "Blocked a paste of" : "Went in at once:"} {moment.chars.toLocaleString()} characters
              </span>
            </li>
          ))}
        </ul>
      </div>
    </Disclosure>
  );
}

/** The answer's length over active typing time. A steady climb is typing straight through; steps down are deletions. */
function GrowthChart({ typing }: { typing: TypingSummary }) {
  if (typing.points.length < 2) return null;
  const width = 600;
  const height = 72;
  const maxX = Math.max(1, typing.activeMs);
  const maxY = Math.max(1, ...typing.points.map(([, length]) => length));
  const x = (value: number) => (value / maxX) * width;
  const y = (value: number) => height - (value / maxY) * height;
  return (
    <figure className="space-y-1">
      <svg viewBox={`-4 -4 ${width + 8} ${height + 8}`} preserveAspectRatio="none" className="h-20 w-full" role="img" aria-label="Answer length over active typing time">
        <polyline
          points={typing.points.map(([at, length]) => `${x(at).toFixed(1)},${y(length).toFixed(1)}`).join(" ")}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.5}
          vectorEffect="non-scaling-stroke"
        />
        {typing.marks.map((mark, index) => (
          <line key={index} x1={x(mark.x)} x2={x(mark.x)} y1={0} y2={height} className="stroke-warning" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
      <figcaption className="text-muted-foreground">
        Answer length over active typing time{typing.marks.length ? ". Amber lines are blocked pastes and text that went in at once." : "."}
      </figcaption>
    </figure>
  );
}
