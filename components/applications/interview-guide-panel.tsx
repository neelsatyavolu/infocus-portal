"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { toast } from "sonner";
import { errorMessage, send } from "@/components/applications/api";
import { Panel } from "@/components/kit/panel";
import { Button } from "@/components/ui/button";
import { formatPacific } from "@/src/lib/applications/format";
import { interviewGuide, interviewMinutes, type InterviewAnswer } from "@/src/lib/applications/interview";
import type { ApplicationDetail } from "@/src/server/applications/review";

/** Runs the transcript summary; shared with the transcript panel, which starts it after a paste. */
export async function requestInterviewSummary(applicationId: string) {
  await send(`/api/applications/entries/${applicationId}/interview-summary`, "POST");
}

/**
 * The 10–15 minute interview, built from this application. Once a transcript is pasted, the AI
 * puts a summary of each answer under the question it belongs to, and lists any other questions.
 */
export function InterviewGuidePanel({ detail }: { detail: ApplicationDetail }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const guide = interviewGuide(detail.application.answers);
  const { interview } = detail;
  const hasTranscript = detail.notes.some((note) => note.kind === "TRANSCRIPT");
  const byKey = new Map<string, InterviewAnswer[]>();
  for (const answer of interview?.answers ?? []) {
    if (answer.key) byKey.set(answer.key, [...(byKey.get(answer.key) ?? []), answer]);
  }
  const others = (interview?.answers ?? []).filter((answer) => !answer.key);

  async function summarize() {
    setBusy(true);
    try {
      await requestInterviewSummary(detail.application.id);
      router.refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel
      title="Interview questions"
      description={
        interview?.at
          ? `About ${Math.round(interviewMinutes(guide))} minutes. Answers summarized from the transcript ${formatPacific(interview.at)}.`
          : `About ${Math.round(interviewMinutes(guide))} minutes, built from this application. Paste the transcript below and the answers fill in here.`
      }
      actions={
        detail.viewer.canManage && hasTranscript ? (
          <Button size="sm" variant="outline" onClick={() => void summarize()} disabled={busy}>
            <Sparkles aria-hidden />
            {busy ? "Summarizing…" : interview ? "Re-summarize" : "Summarize answers"}
          </Button>
        ) : null
      }
    >
      <ol className="space-y-4">
        {guide.map((question, index) => {
          const answers = byKey.get(question.key) ?? [];
          return (
            <li key={question.key} className="flex gap-3">
              <span className="w-5 shrink-0 pt-px font-mono text-[13px] tabular-nums text-muted-foreground">{index + 1}</span>
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-medium leading-snug">{question.question}</p>
                  <span className="shrink-0 font-mono text-[12px] tabular-nums text-muted-foreground">{question.minutes} min</span>
                </div>
                <p className="text-[13px] leading-snug text-muted-foreground">Listen for: {question.listenFor}</p>
                {interview ? (
                  answers.length ? (
                    <div className="space-y-1.5 rounded-md border border-border bg-[var(--ink-3)] px-3 py-2 text-sm leading-relaxed">
                      {answers.map((answer, n) => (
                        <p key={n} className="whitespace-pre-line break-words">{answer.summary}</p>
                      ))}
                    </div>
                  ) : (
                    <p className="rounded-md border border-dashed border-border px-3 py-2 text-[13px] text-muted-foreground">Not asked in the transcript.</p>
                  )
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
      {others.length ? (
        <div className="mt-5 space-y-3 border-t border-border pt-4">
          <p className="text-[11px] font-medium uppercase leading-tight tracking-[0.11em] text-muted-foreground">Other questions asked</p>
          <ul className="space-y-3">
            {others.map((answer, n) => (
              <li key={n} className="space-y-1.5">
                <p className="text-sm font-medium leading-snug">{answer.question}</p>
                <p className="whitespace-pre-line break-words rounded-md border border-border bg-[var(--ink-3)] px-3 py-2 text-sm leading-relaxed">{answer.summary}</p>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </Panel>
  );
}
