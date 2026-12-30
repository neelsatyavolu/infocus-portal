"use client";

import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Play, X } from "lucide-react";
import { toast } from "sonner";
import { errorMessage, send } from "@/components/applications/api";
import { RoughCutPlayer } from "@/components/applications/rough-cut-player";
import { Panel } from "@/components/kit/panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AiDetectionTag } from "@/components/applications/ai-detection-tag";
import { countWords, formatTimestamp } from "@/src/lib/applications/answers";
import type { ApplicationDetail } from "@/src/server/applications/review";

const label = "text-[13px] font-medium leading-tight text-muted-foreground";

/**
 * The applicant's package review for reviewers: open their notes full screen beside the cut, each
 * exec's 0–100 grade of the feedback quality, and their overall feedback, air call and reasoning.
 */
export function FeedbackReviewPanel({ detail }: { detail: ApplicationDetail }) {
  const [open, setOpen] = useState(false);
  const { application, config, feedbackGrades } = detail;
  const { answers } = application;
  const cut = config.roughCut;

  return (
    <Panel
      title="Package review"
      description={`${answers.cutNotes.length} ${answers.cutNotes.length === 1 ? "note" : "notes"} on the rough cut`}
      actions={
        <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
          <Play aria-hidden />
          Open
        </Button>
      }
    >
      <div className="space-y-5">
        <section className="space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <p className={label}>Feedback quality</p>
            <span className="text-[13px]">{feedbackGrades.average ?? "–"}<span className="text-muted-foreground"> / 100 avg</span></span>
          </div>
          {feedbackGrades.grades.length ? (
            <ul className="space-y-1 text-sm">
              {feedbackGrades.grades.map((grade) => (
                <li key={grade.userId} className="flex items-baseline justify-between gap-2">
                  <span className="text-muted-foreground">{grade.name}</span>
                  <span>{grade.score}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No grades yet. Open the review to grade it.</p>
          )}
          {detail.viewer.canManage ? <GradeInput key={detail.feedbackGrades.mine ?? "none"} detail={detail} /> : null}
        </section>

        <section className="space-y-2 border-t border-border pt-4">
          <div className="flex items-baseline justify-between gap-2">
            <p className={label}>{cut.summaryPrompt}</p>
            <span className="flex shrink-0 items-center gap-2">
              <AiDetectionTag entry={detail.aiDetection.cutSummary} />
              <span className="text-[13px] text-muted-foreground">
                {countWords(answers.cutSummary)}/{cut.summaryMaxWords}
              </span>
            </span>
          </div>
          <p className="whitespace-pre-line break-words text-sm leading-relaxed">{answers.cutSummary || <span className="text-muted-foreground">Not answered</span>}</p>
        </section>

        <section className="space-y-1 border-t border-border pt-4">
          <div className="flex items-baseline justify-between gap-2">
            <p className={label}>Air decision</p>
            <AiDetectionTag entry={detail.aiDetection.airReason} />
          </div>
          <p className="text-sm font-medium">{answers.airDecision || <span className="font-normal text-muted-foreground">Not answered</span>}</p>
          {answers.airReason ? <p className="whitespace-pre-line break-words text-sm leading-relaxed text-muted-foreground">{answers.airReason}</p> : null}
        </section>
      </div>
      <ReviewViewer detail={detail} open={open} onClose={() => setOpen(false)} />
    </Panel>
  );
}

function GradeInput({ detail }: { detail: ApplicationDetail }) {
  const router = useRouter();
  const id = useId();
  const mine = detail.feedbackGrades.mine;
  const [value, setValue] = useState(mine === null ? "" : String(mine));
  const [busy, setBusy] = useState(false);
  const parsed = value.trim() === "" ? null : Number(value);
  const valid = parsed === null || (Number.isInteger(parsed) && parsed >= 0 && parsed <= 100);

  async function save() {
    if (!valid) return;
    setBusy(true);
    try {
      await send(`/api/applications/entries/${detail.application.id}/feedback-grade`, "PUT", { score: parsed });
      toast.success(parsed === null ? "Grade cleared" : "Grade saved");
      router.refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-2 pt-1">
      <label htmlFor={id} className="text-sm">
        Your grade
      </label>
      <Input
        id={id}
        inputMode="numeric"
        className="h-control-sm w-20"
        value={value}
        placeholder="0–100"
        aria-invalid={!valid}
        onChange={(event) => setValue(event.target.value.replace(/[^\d]/g, "").slice(0, 3))}
        onKeyDown={(event) => {
          if (event.key === "Enter") void save();
        }}
      />
      <span className="text-sm text-muted-foreground">/ 100</span>
      <Button size="sm" variant="outline" disabled={busy || !valid || parsed === mine} onClick={() => void save()}>
        Save
      </Button>
    </div>
  );
}

/** Their notes beside the cut, read-only; a timestamp jumps the video there. */
function ReviewViewer({ detail, open, onClose }: { detail: ApplicationDetail; open: boolean; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const { application, round } = detail;

  function seek(t: number) {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = t;
    void video.play().catch(() => undefined);
  }

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => (next ? undefined : onClose())}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content className="sheet-bottom-motion fixed inset-0 z-50 flex flex-col bg-background outline-none" aria-describedby={undefined}>
          <header className="flex flex-wrap items-center justify-between gap-3 px-4 pb-1 pt-[max(1rem,env(safe-area-inset-top))] md:px-6">
            <DialogPrimitive.Title className="min-w-0 flex-1 text-xl font-semibold">{application.name}’s package review</DialogPrimitive.Title>
            {/* Phones: Close stays beside the title and the grade gets its own line. */}
              {detail.viewer.canManage ? (
                <div className="max-sm:order-last max-sm:basis-full">
                  <GradeInput key={detail.feedbackGrades.mine ?? "none"} detail={detail} />
                </div>
              ) : null}
              <DialogPrimitive.Close asChild>
                <Button size="sm" variant="ghost" className="shrink-0">
                  <X aria-hidden />
                  Close
                </Button>
              </DialogPrimitive.Close>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto lg:grid lg:grid-cols-[minmax(0,1fr)_420px] lg:overflow-hidden">
            <div className="p-4 md:p-6 lg:overflow-y-auto lg:pt-4">
              <div className="mx-auto w-full lg:max-w-[calc((100dvh-7rem)*16/9)]">
                <RoughCutPlayer roundId={round.id} src={round.roughCutUrl} videoRef={videoRef} className="rounded-lg" />
              </div>
            </div>
            <div className="p-4 pt-0 md:p-6 md:pt-0 lg:overflow-y-auto lg:pl-0 lg:pt-4">
              <p className={`${label} mb-3`}>Notes ({application.answers.cutNotes.length})</p>
              {application.answers.cutNotes.length ? (
                <ol className="divide-y divide-border rounded-xl bg-card">
                  {application.answers.cutNotes.map((note) => (
                    <li key={note.id} className="flex gap-3 px-4 py-3 text-sm">
                      <Button type="button" size="sm" variant="outline" className="shrink-0 font-mono tabular-nums" onClick={() => seek(note.t)}>
                        {formatTimestamp(note.t)}
                      </Button>
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-[13px] font-medium text-muted-foreground">{note.category || "No category"}</p>
                        <p className="whitespace-pre-line break-words">{note.text}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-sm text-muted-foreground">No notes.</p>
              )}
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
