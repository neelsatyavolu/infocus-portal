"use client";

import { AiPolicy } from "@/components/applications/ai-policy";
import { TypedAnswer } from "@/components/applications/typed-answer";
import { Field } from "@/components/kit/field";
import { Textarea } from "@/components/ui/textarea";
import { WordCount } from "@/components/applications/word-count";
import { ANSWER_FIELDS, type ApplicationAnswers } from "@/src/lib/applications/answers";
import type { ApplicantConfig } from "@/src/lib/applications/config";
import type { TypingRecorder } from "@/src/lib/applications/typing-log";

/** The short answers (three for producer rounds, one for manager rounds) with live word counts (the server counts too). */
export function AnswersStep({
  answers,
  config,
  typing,
  onBlockedPaste,
  onChange
}: {
  answers: ApplicationAnswers;
  config: ApplicantConfig;
  /** Producer rounds: answers must be typed in the box, and the typing is logged here. */
  typing?: TypingRecorder;
  onBlockedPaste?: () => void;
  onChange: (patch: Partial<ApplicationAnswers>) => void;
}) {
  return (
    <div className="space-y-6">
      <AiPolicy text={config.aiPolicy} />
      {typing ? (
        <p className="text-sm text-muted-foreground">
          Write your answers here, drafts included: pasting is turned off. We record when you type and how much you add or delete, and reviewers can see that record.
          The spelling and grammar check under each box is fine to use. It runs on your device and isn&apos;t AI.
        </p>
      ) : null}
      {config.questions.map((question, index) => {
        const field = ANSWER_FIELDS[index]!;
        const id = `app-${field}`;
        const count = <WordCount id={`${id}-count`} value={answers[field]} max={question.maxWords} softMin={question.softMinWords} />;
        return (
          <Field key={field} label={config.questions.length > 1 ? `Question ${index + 1}` : "Short answer"} htmlFor={id} required>
            <p className="text-[15px] font-medium leading-snug text-foreground">{question.prompt}</p>
            {typing ? (
              <TypedAnswer
                id={id}
                value={answers[field]}
                describedBy={`${id}-count`}
                onChange={(value) => onChange({ [field]: value })}
                onEdit={(...edit) => typing.record(index, ...edit)}
                onBlocked={() => onBlockedPaste?.()}
                footer={count}
              />
            ) : (
              <>
                <Textarea
                  id={id}
                  rows={8}
                  value={answers[field]}
                  aria-describedby={`${id}-count`}
                  onChange={(event) => onChange({ [field]: event.target.value })}
                  className="min-h-44"
                />
                {count}
              </>
            )}
          </Field>
        );
      })}
    </div>
  );
}
