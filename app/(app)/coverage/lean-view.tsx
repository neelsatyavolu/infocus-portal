"use client";

import { useEffect, useState } from "react";
import { Scale } from "lucide-react";
import { Alert } from "@/components/kit/alert";
import { Disclosure } from "@/components/kit/disclosure";
import { EmptyState } from "@/components/kit/empty-state";
import { Spinner } from "@/components/kit/spinner";
import { Button } from "@/components/ui/button";
import type { LeanReport } from "@/src/lib/coverage-lean-report";
import { schoolYearLabel, schoolYearOf } from "@/src/lib/coverage";
import type { LeanRunView } from "@/src/server/coverage-lean";
import { LeanCoverageMix, LeanCraftNotes, LeanEvidenceList } from "./lean-evidence";
import { LeanScore } from "./lean-meter";
import { LeanStoryChoice } from "./lean-selection";

const POLL_MS = 8_000;
const when = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

async function call(method: "GET" | "POST"): Promise<LeanRunView | null> {
  const response = await fetch("/api/coverage/lean", { method, cache: "no-store" });
  const body = (await response.json().catch(() => null)) as { data?: { run?: LeanRunView | null }; error?: string } | null;
  if (!response.ok) throw new Error(body?.error || `The check couldn't start (HTTP ${response.status}).`);
  return body?.data?.run ?? null;
}

function rangeLabel(windowStart: string) {
  const first = schoolYearOf(new Date(windowStart));
  return `${schoolYearLabel(first)} and ${schoolYearLabel(first + 1)}`;
}

function bucketNote(count: number, total: number, kind: string) {
  return `${count} ${kind} ${count === 1 ? "piece" : "pieces"} touched a partisan issue, out of ${total} stories.`;
}

function Method() {
  return (
    <Disclosure summary="How this works" variant="section">
      <div className="max-w-[70ch] space-y-2 text-sm leading-relaxed text-[var(--ink-text)]">
        <p>
          It follows how AllSides and Ad Fontes Media rate outlets. An AI model (Nemotron on NVIDIA) first sorts every aired story from the
          past two school years by title: no political issue, a local civic issue, or a partisan issue (one where elected Democrats and
          Republicans take opposite sides). Partisan stories and commentaries are then read in full from their YouTube captions.
        </p>
        <p>
          Each one gets three scores from −2 to +2: whether it argues a side, loaded words in the newsroom&rsquo;s own narration (not what
          interviewees say), and whether its sources lean one way. Their sum is the story&rsquo;s lean on AllSides&rsquo; −6 to +6 scale.
          Partisan stories are read three times and the middle reading is kept. A quote the model gives that isn&rsquo;t word for word in
          the transcript is thrown out, and a score left without a quote falls to 0.
        </p>
        <p>
          News and commentary are scored apart, like a paper&rsquo;s news and opinion pages. Stories with no partisan issue don&rsquo;t
          count toward either score: a semester of sports isn&rsquo;t &ldquo;very Center&rdquo;, it&rsquo;s barely political.
          Story choice is shown on its own: whose concerns each political story&rsquo;s topic centered. It never moves the lean
          scores, but while it&rsquo;s lopsided each Ideas set suggests one story that brings in the other side&rsquo;s concerns. Fewer than 5
          partisan stories isn&rsquo;t rated, and Medium is the highest confidence until a student panel checks the model. Center
          doesn&rsquo;t mean unbiased.
        </p>
      </div>
    </Disclosure>
  );
}

function Report({ report }: { report: LeanReport }) {
  const { totals } = report;
  return (
    <div className="space-y-5">
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        <LeanScore title="News" bucket={report.news} note={bucketNote(report.news.count, totals.stories, "news")} />
        <LeanScore title="Commentary" bucket={report.commentary} note={bucketNote(report.commentary.count, totals.stories, "opinion")} />
        <div className="md:col-span-2 xl:col-span-1">
          <LeanStoryChoice selection={report.selection} />
        </div>
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <LeanEvidenceList evidence={report.evidence} />
        <div className="space-y-5">
          <LeanCoverageMix report={report} />
          <LeanCraftNotes craft={report.craft} />
        </div>
      </div>
      <Method />
    </div>
  );
}

export function LeanView({ initialRun }: { initialRun: LeanRunView | null }) {
  const [run, setRun] = useState(initialRun);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const running = run?.status === "running";

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      call("GET").then(setRun, () => undefined);
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [running]);

  const start = async () => {
    setStarting(true);
    setError(null);
    try {
      setRun(await call("POST"));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The check couldn't start.");
    } finally {
      setStarting(false);
    }
  };

  const report = (run?.report ?? null) as LeanReport | null;
  const status = running
    ? run?.progress || "Working"
    : report && run?.reportAt
      ? `Checked ${when.format(new Date(run.reportAt))}${run.requestedBy && run.status === "done" ? ` by ${run.requestedBy}` : ""} · ${rangeLabel(report.windowStart)}`
      : "Not checked yet";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-card px-4 py-3">
        <p className="flex min-w-0 items-center gap-2 text-sm text-[var(--ink-text)]" aria-live="polite">
          {running ? <Spinner size="sm" /> : null}
          <span className="min-w-0">{status}</span>
        </p>
        <Button onClick={start} disabled={running || starting}>
          {running ? "Checking…" : report ? "Run again" : "Run check"}
        </Button>
      </div>
      {error ? <Alert tone="danger" title="Couldn't start the check">{error}</Alert> : null}
      {run?.status === "failed" ? <Alert tone="danger" title="The last check didn't finish">{run.error ?? "Try running it again."}</Alert> : null}
      {report ? (
        <Report report={report} />
      ) : (
        <div className="rounded-md border border-border bg-card">
          <EmptyState
            size="page"
            icon={Scale}
            title={running ? "The first check is running" : "Check InFocus's political lean"}
            description={
              running
                ? "It reads every political story and commentary from the past two school years. The first run takes about half an hour; you can leave this page."
                : "An AI reads every political story and commentary from the past two school years, the way AllSides rates outlets, and shows the quotes behind every score."
            }
            className="md:py-12"
          />
        </div>
      )}
    </div>
  );
}
