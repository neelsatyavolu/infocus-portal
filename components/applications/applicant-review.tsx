"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Printer, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { errorMessage, send } from "@/components/applications/api";
import { ApplicationSummary } from "@/components/applications/application-summary";
import { FeedbackReviewPanel } from "@/components/applications/feedback-review-panel";
import { InterviewGuidePanel, requestInterviewSummary } from "@/components/applications/interview-guide-panel";
import { IconButton } from "@/components/kit/icon-button";
import { Panel } from "@/components/kit/panel";
import { StatusTag } from "@/components/kit/status-tag";
import { Button, buttonVariants } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ordinal } from "@/src/lib/applications/desk";
import { formatPacific } from "@/src/lib/applications/format";
import type { ApplicationDetail } from "@/src/server/applications/review";

/** One applicant, for reviewers: answers beside the rough cut, AI read, votes, notes and interview prep. */
export function ApplicantReview({ detail }: { detail: ApplicationDetail }) {
  const { application, round, config } = detail;
  const base = `/applications/manage/${round.id}`;

  return (
    <div className="space-y-5">
      {/* A plain header (not a second hero) so the pane's top edge lines up with the applicant list. */}
      <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0 space-y-1">
          <div className="flex min-h-8 flex-wrap items-center gap-2">
            <h2 className="text-xl font-semibold leading-tight tracking-[-0.01em]">{application.name}</h2>
            {application.isMock ? <StatusTag tone="review">Mock</StatusTag> : null}
            {application.status === "SUBMITTED" ? <StatusTag tone="success">Submitted</StatusTag> : <StatusTag tone="warning">Draft</StatusTag>}
          </div>
          <p className="text-sm text-muted-foreground">
            {application.submittedAt ? `Submitted ${formatPacific(application.submittedAt)} · version ${application.version}` : "Not submitted yet"}
          </p>
        </div>
        <Link href={`${base}/a/${application.id}/print` as never} className={buttonVariants({ variant: "outline", size: "sm" })}>
          <Printer aria-hidden />
          Interview sheet
        </Link>
      </header>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_24rem] xl:items-start">
        <div className="space-y-5">
          <Panel title="Application">
            <ApplicationSummary answers={application.answers} config={config} hideCut />
          </Panel>
          <InterviewGuidePanel detail={detail} />
          <NotesPanel detail={detail} kind="INTERVIEW" title="Your follow-up questions" description="Extra questions of your own. They print under the interview questions." />
          <NotesPanel detail={detail} kind="NOTE" title="Reviewer notes" description="Private to reviewers. Applicants never see these." />
          <NotesPanel detail={detail} kind="TRANSCRIPT" title="Interview transcripts" description="Paste the recorded interview's transcript (formal interview, follow-up). The AI summarizes each answer into the interview questions above. Private to reviewers." />
        </div>

        <div className="space-y-5 xl:sticky xl:top-[calc(var(--app-header-h,0px)+1rem)] xl:max-h-[calc(100dvh-var(--app-header-h,0px)-2rem)] xl:overflow-y-auto">
          <FeedbackReviewPanel detail={detail} />
          {application.status === "SUBMITTED" ? <VotePanel detail={detail} /> : null}
          <AiPanel detail={detail} />
        </div>
      </div>
    </div>
  );
}

function VotePanel({ detail }: { detail: ApplicationDetail }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const { votes, config, viewer, round, application } = detail;
  const locked = Boolean(round.releaseAt);
  const mine = votes.byVoter[viewer.userId] ?? null;
  const winner = config.decisions.find((decision) => decision.key === (application.decisionKey ?? votes.tally.winner));

  async function vote(optionKey: string | null) {
    setBusy(true);
    try {
      await send(`/api/applications/entries/${application.id}/vote`, "PUT", { optionKey });
      router.refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel
      title="Final decision"
      padding="md"
      status={winner ? <StatusTag tone="success">{winner.label}</StatusTag> : <StatusTag tone="muted">{votes.tally.cast ? "Split" : "No votes"}</StatusTag>}
      description={`Needs ${votes.tally.needed} of ${votes.voters.length} votes.${locked ? " Votes are locked for release." : ""}`}
    >
      <div className="space-y-3">
        {viewer.isVoter ? (
          <div className="flex flex-wrap gap-2">
            {config.decisions.map((decision) => (
              <Button
                key={decision.key}
                size="sm"
                variant={mine === decision.key ? "default" : "outline"}
                aria-pressed={mine === decision.key}
                disabled={busy || locked}
                onClick={() => void vote(mine === decision.key ? null : decision.key)}
              >
                {decision.label}
              </Button>
            ))}
          </div>
        ) : null}
        <ul className="space-y-1 text-[13px]">
          {votes.voters.map((voter) => {
            const pick = config.decisions.find((decision) => decision.key === votes.byVoter[voter.id]);
            return (
              <li key={voter.id} className="flex justify-between gap-2">
                <span>{voter.name}</span>
                <span className={pick ? "text-foreground" : "text-muted-foreground"}>{pick?.label ?? "No vote"}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </Panel>
  );
}

function AiPanel({ detail }: { detail: ApplicationDetail }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const { ai, config, viewer, application } = detail;

  async function run() {
    setBusy(true);
    try {
      await send(`/api/applications/entries/${application.id}/ai-read`, "POST");
      router.refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel
      title="AI read"
      padding="md"
      status={<StatusTag tone="muted">Reference only</StatusTag>}
      description={ai?.standing ? `${ordinal(ai.standing.place)} of ${ai.standing.of} AI-read applicants · ${ai.standing.total} / ${config.rubric.length * 5}` : "Scores the written answers against the rubric. It never sees names or class records."}
      actions={
        viewer.canManage && application.status === "SUBMITTED" ? (
          <Button size="sm" variant="outline" onClick={() => void run()} disabled={busy}>
            <Sparkles aria-hidden />
            {busy ? "Reading…" : ai ? "Re-run" : "Run"}
          </Button>
        ) : null
      }
    >
      {ai ? (
        <div className="space-y-3">
          <ul className="space-y-2.5">
            {config.rubric.map((criterion) => {
              const score = ai.scores[criterion.key];
              const place = ai.standing?.criteria[criterion.key]?.place;
              return (
                <li key={criterion.key} className="space-y-0.5">
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="font-medium">{criterion.label}</span>
                    <span className="font-mono text-[13px] tabular-nums">
                      {score?.score ?? "–"}/5{place ? <span className="text-muted-foreground"> · {ordinal(place)}</span> : null}
                    </span>
                  </div>
                  {score?.reason ? <p className="text-[13px] leading-snug text-muted-foreground">{score.reason}</p> : null}
                </li>
              );
            })}
          </ul>
          {ai.summary ? <p className="border-t border-border pt-3 text-[13px] leading-snug">{ai.summary}</p> : null}
          {ai.readAt ? <p className="font-mono text-[11px] text-muted-foreground">Read {formatPacific(ai.readAt)}</p> : null}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{application.status === "SUBMITTED" ? "Not run yet." : "Runs once the application is submitted."}</p>
      )}
    </Panel>
  );
}

type NoteKind = "NOTE" | "INTERVIEW" | "TRANSCRIPT";

const NOTE_COPY: Record<NoteKind, { label: string; placeholder: string; max: number; rows: number }> = {
  NOTE: { label: "New note", placeholder: "What stood out?", max: 4000, rows: 2 },
  INTERVIEW: { label: "New interview question", placeholder: "Ask about…", max: 4000, rows: 2 },
  TRANSCRIPT: { label: "Paste a transcript", placeholder: "Paste the interview transcript. Start with a line like \"Formal interview, Mar 6\".", max: 100_000, rows: 6 }
};

function NotesPanel({ detail, kind, title, description }: { detail: ApplicationDetail; kind: NoteKind; title: string; description: string }) {
  const copy = NOTE_COPY[kind];
  const router = useRouter();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const notes = detail.notes.filter((note) => note.kind === kind);

  async function add() {
    if (!text.trim()) return;
    setBusy(true);
    try {
      await send(`/api/applications/entries/${detail.application.id}/notes`, "POST", { kind, text });
      setText("");
      router.refresh();
      if (kind === "TRANSCRIPT" && detail.viewer.canManage) {
        toast.promise(requestInterviewSummary(detail.application.id).then(() => router.refresh()), {
          loading: "Summarizing the answers…",
          success: "Answers added to the interview questions",
          error: (error: unknown) => errorMessage(error)
        });
      }
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function remove(noteId: string) {
    try {
      await send(`/api/applications/notes/${noteId}`, "DELETE");
      router.refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  return (
    <Panel title={title} count={notes.length} description={description}>
      <div className="space-y-3">
        {notes.length ? (
          <ul className="divide-y divide-border rounded-md border border-border">
            {notes.map((note) => (
              <li key={note.id} className="flex gap-3 px-3 py-2.5">
                <div className="min-w-0 flex-1 space-y-0.5">
                  {kind === "TRANSCRIPT" ? (
                    <details className="group">
                      <summary className="cursor-pointer text-sm font-medium marker:text-muted-foreground">
                        {note.text.split("\n")[0]?.slice(0, 120) || "Transcript"}
                        <span className="ml-2 font-mono text-[12px] font-normal tabular-nums text-muted-foreground">
                          {note.text.split(/\s+/).filter(Boolean).length.toLocaleString()} words
                        </span>
                      </summary>
                      <p className="mt-2 max-h-[32rem] overflow-y-auto whitespace-pre-line break-words text-sm leading-relaxed">{note.text}</p>
                    </details>
                  ) : (
                    <p className="whitespace-pre-line break-words text-sm">{note.text}</p>
                  )}
                  <p className="text-[12px] text-muted-foreground">
                    {note.author} · {formatPacific(note.createdAt)}
                  </p>
                </div>
                {note.authorId === detail.viewer.userId || detail.viewer.canManage ? (
                  <IconButton label="Delete" icon={Trash2} size="sm" variant="ghost" onClick={() => void remove(note.id)} />
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <Textarea
            aria-label={copy.label}
            rows={copy.rows}
            value={text}
            maxLength={copy.max}
            placeholder={copy.placeholder}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) void add();
            }}
          />
          <Button variant="outline" onClick={() => void add()} disabled={busy || !text.trim()}>
            Add
          </Button>
        </div>
      </div>
    </Panel>
  );
}
