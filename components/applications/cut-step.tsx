"use client";

import { useState } from "react";
import { Film, Play } from "lucide-react";
import { CutReviewScreen } from "@/components/applications/cut-review-screen";
import { WordCount } from "@/components/applications/word-count";
import { EmptyState } from "@/components/kit/empty-state";
import { Field, FormSection } from "@/components/kit/field";
import { StatusTag } from "@/components/kit/status-tag";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { ApplicationAnswers, CutNote } from "@/src/lib/applications/answers";
import type { ApplicantConfig } from "@/src/lib/applications/config";

type Props = {
  roundId: string;
  hasRoughCut: boolean;
  answers: ApplicationAnswers;
  config: ApplicantConfig;
  onChange: (patch: Partial<ApplicationAnswers>) => void;
};

/**
 * Section 3: open the package review full screen (briefing popup, timestamped notes beside the
 * video), then, once they say they're done, the overall feedback, air decision and reasoning.
 */
export function CutStep({ roundId, hasRoughCut, answers, config, onChange }: Props) {
  const cut = config.roughCut;
  const [open, setOpen] = useState(false);
  const [briefed, setBriefed] = useState(false);
  const noteCount = answers.cutNotes.length;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="max-w-[70ch] text-[15px] font-medium leading-snug">{cut.instructions}</p>
        {cut.context ? <p className="max-w-[70ch] whitespace-pre-line text-sm text-muted-foreground">{cut.context}</p> : null}
      </div>

      {hasRoughCut ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-card px-4 py-3 md:px-5">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="text-sm font-semibold">Package review</span>
            {answers.cutReviewDone ? <StatusTag tone="success">Done</StatusTag> : noteCount ? <StatusTag tone="warning">In progress</StatusTag> : null}
            <span className="font-mono-broadcast text-[13px] tabular-nums text-muted-foreground">
              {noteCount} {noteCount === 1 ? "note" : "notes"}
            </span>
          </div>
          <Button type="button" variant={answers.cutReviewDone ? "outline" : "default"} onClick={() => setOpen(true)}>
            <Play aria-hidden />
            {answers.cutReviewDone ? "Reopen the review" : noteCount ? "Continue the review" : "Open the package review"}
          </Button>
        </div>
      ) : (
        <EmptyState icon={Film} title="The rough cut isn't posted yet" description="Check back soon. You can fill in the other sections meanwhile." />
      )}

      <CutReviewScreen
        open={open}
        roundId={roundId}
        notes={answers.cutNotes}
        config={cut}
        briefFirst={!briefed}
        onBriefed={() => setBriefed(true)}
        onNotesChange={(cutNotes: CutNote[]) => onChange({ cutNotes })}
        onClose={() => setOpen(false)}
        onDone={() => {
          onChange({ cutReviewDone: true });
          setOpen(false);
        }}
      />

      {answers.cutReviewDone ? (
        <FormSection title="Your call">
          <Field label={cut.summaryPrompt} htmlFor="app-summary" required>
            <Textarea id="app-summary" rows={6} value={answers.cutSummary} onChange={(e) => onChange({ cutSummary: e.target.value })} aria-describedby="app-summary-count" />
            <WordCount id="app-summary-count" value={answers.cutSummary} max={cut.summaryMaxWords} />
          </Field>
          <Field label="Air decision" required>
            <div role="radiogroup" aria-label="Air decision" className="flex flex-wrap gap-2">
              {cut.airOptions.map((option) => (
                <Button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={answers.airDecision === option}
                  variant={answers.airDecision === option ? "default" : "outline"}
                  onClick={() => onChange({ airDecision: option })}
                >
                  {option}
                </Button>
              ))}
            </div>
          </Field>
          <Field label="Your reasoning" htmlFor="app-air-reason" required>
            <Input id="app-air-reason" value={answers.airReason} onChange={(e) => onChange({ airReason: e.target.value })} aria-describedby="app-air-count" />
            <WordCount id="app-air-count" value={answers.airReason} max={cut.airReasonMaxWords} />
          </Field>
        </FormSection>
      ) : (
        <p className="text-sm text-muted-foreground">
          When you finish the review, you’ll give your overall feedback on the package, an air decision and your reasoning here.
        </p>
      )}
    </div>
  );
}
