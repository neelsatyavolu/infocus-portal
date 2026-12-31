"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { errorMessage, send } from "@/components/applications/api";
import { ApplicationSummary } from "@/components/applications/application-summary";
import { FeedbackReviewPanel } from "@/components/applications/feedback-review-panel";
import { InterviewGuidePanel, requestInterviewSummary } from "@/components/applications/interview-guide-panel";
import { OverviewNote } from "@/components/applications/overview-note";
import { IconButton } from "@/components/kit/icon-button";
import { Panel, PanelLink } from "@/components/kit/panel";
import { StatusTag } from "@/components/kit/status-tag";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ordinal } from "@/src/lib/applications/desk";
import { aiScoreMax } from "@/src/lib/applications/config";
import { formatPacific } from "@/src/lib/applications/format";
import type { ApplicationDetail } from "@/src/server/applications/review";
import { Disclosure } from "@/components/kit/disclosure";
import { SmoothHeight } from "@/components/public-entry/motion";

/** One applicant, for reviewers: answers beside the rough cut, AI read, votes, notes and interview prep. */
export function ApplicantReview({ detail }: { detail: ApplicationDetail }) {
  const { application, config } = detail;
  // Manager rounds have no rough cut and no interviews.
  const manager = config.kind === "manager";

  return (
    <div className="space-y-4">
      {/* A plain header, not a second page title. */}
      <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0 space-y-1">
          <div className="flex min-h-8 flex-wrap items-center gap-x-3 gap-y-1">
            <h2 className="text-xl font-semibold leading-tight">{application.name}</h2>
            {application.isMock ? <StatusTag tone="review">Mock</StatusTag> : null}
            {application.status === "SUBMITTED" ? <StatusTag tone="success">Submitted</StatusTag> : <StatusTag tone="warning">Draft</StatusTag>}
            {detail.interviewSlot ? <StatusTag tone="info">Interview {detail.interviewSlot}</StatusTag> : null}
          </div>
          <p className="text-sm text-muted-foreground">
            {application.submittedAt ? `Submitted ${formatPacific(application.submittedAt)} · version ${application.version}` : "Not submitted yet"}
          </p>
        </div>
      </header>

      <OverviewNote key={application.id} applicationId={application.id} initial={detail.overviewNote} />

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="min-w-0 space-y-4">
          <Panel title="Application">
            <ApplicationSummary answers={application.answers} config={config} videoUrl={application.videoUrl} hideCut aiDetection={detail.aiDetection} typing={detail.typing} />
          </Panel>
          {manager ? null : <InterviewGuidePanel detail={detail} />}
          {manager ? null : (
            <NotesPanel detail={detail} kind="INTERVIEW" title="Your follow-up questions" description="Extra questions of your own. They print under the interview questions." />
          )}
          <NotesPanel detail={detail} kind="NOTE" title="Reviewer notes" description="Private to reviewers. Applicants never see these." />
          {manager ? null : (
            <NotesPanel detail={detail} kind="TRANSCRIPT" title="Interview transcripts" description="Paste the recorded interview's transcript (formal interview, follow-up). The AI summarizes each answer into the interview questions above. Private to reviewers." />
          )}
        </div>

        <div className="min-w-0 space-y-4 xl:sticky xl:top-[calc(var(--app-header-h,0px)+1rem)] xl:max-h-[calc(100dvh-var(--app-header-h,0px)-2rem)] xl:overflow-y-auto">
          {manager ? null : <FeedbackReviewPanel detail={detail} />}
          {application.status === "SUBMITTED" ? <VotePanel detail={detail} /> : null}
          <AiPanel detail={detail} />
        </div>
      </div>
    </div>
  );
}

/** Read-only here: picks and votes happen only on the Decision desk, so there's one place to act. */
function VotePanel({ detail }: { detail: ApplicationDetail }) {
  const { votes, config, round, application } = detail;
  const winner = config.decisions.find((decision) => decision.key === (application.decisionKey ?? votes.tally.winner));

  return (
    <Panel
      title="Final vote"
      status={winner ? <StatusTag tone="success">{winner.label}</StatusTag> : <StatusTag tone="muted">{votes.tally.cast ? "Split" : "No votes"}</StatusTag>}
      description={`Needs ${votes.tally.needed} of ${votes.voters.length} votes. Vote on the Decision desk.`}
      actions={<PanelLink href={`/applications/manage/${round.id}/desk`}>Decision desk</PanelLink>}
    >
      <ul className="space-y-1 text-[13px]">
        {votes.voters.map((voter) => {
          const pick = config.decisions.find((decision) => decision.key === votes.byVoter[voter.id]);
          return (
            <li key={voter.id} className="flex justify-between gap-4">
              <span>{voter.name}</span>
              <span className={pick ? "text-right text-foreground" : "text-right text-muted-foreground"}>{pick?.label ?? "No vote"}</span>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

function AiPanel({ detail }: { detail: ApplicationDetail }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const { ai, config, viewer, application } = detail;
  const max = aiScoreMax(config);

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
      status={<StatusTag tone="muted">Reference only</StatusTag>}
      description={ai?.standing ? `${ordinal(ai.standing.place)} of ${ai.standing.of} AI-read applicants · ${ai.standing.total} / ${config.rubric.length * max}` : "Scores the written answers against the rubric. It never sees names or class records."}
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
                    <span className="text-[13px]">
                      {score?.score ?? "–"}/{max}{place ? <span className="text-muted-foreground"> · {ordinal(place)}</span> : null}
                    </span>
                  </div>
                  {score?.reason ? <p className="text-[13px] leading-snug text-muted-foreground">{score.reason}</p> : null}
                </li>
              );
            })}
          </ul>
          {ai.summary ? <p className="border-t border-border pt-3 text-[13px] leading-snug">{ai.summary}</p> : null}
          {ai.readAt ? <p className="text-[13px] text-muted-foreground">Read {formatPacific(ai.readAt)}</p> : null}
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
      <SmoothHeight>
      <div className="space-y-3">
        {notes.length ? (
          <ul className="divide-y divide-border rounded-lg bg-well">
            {notes.map((note) => (
              <li key={note.id} className="flex gap-3 px-4 py-3">
                <div className="min-w-0 flex-1 space-y-0.5">
                  {kind === "TRANSCRIPT" ? (
                    <Disclosure
                      summary={
                        <>
                          <span className="text-sm text-foreground">{note.text.split("\n")[0]?.slice(0, 120) || "Transcript"}</span>
                          <span className="ml-2 font-normal">{note.text.split(/\s+/).filter(Boolean).length.toLocaleString()} words</span>
                        </>
                      }
                      bodyClassName="pb-2 pt-0"
                    >
                      <p className="max-h-[32rem] overflow-y-auto whitespace-pre-line break-words text-sm leading-relaxed">{note.text}</p>
                    </Disclosure>
                  ) : (
                    <p className="whitespace-pre-line break-words text-sm">{note.text}</p>
                  )}
                  <p className="text-[13px] text-muted-foreground">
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
      </SmoothHeight>
    </Panel>
  );
}
