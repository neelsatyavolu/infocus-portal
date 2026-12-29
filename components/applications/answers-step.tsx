"use client";

import { AiPolicy } from "@/components/applications/ai-policy";
import { Field } from "@/components/kit/field";
import { Textarea } from "@/components/ui/textarea";
import { WordCount } from "@/components/applications/word-count";
import { ANSWER_FIELDS, type ApplicationAnswers } from "@/src/lib/applications/answers";
import type { ApplicantConfig } from "@/src/lib/applications/config";

/** The short answers (three for producer rounds, one for manager rounds) with live word counts (the server counts too). */
export function AnswersStep({
  answers,
  config,
  onChange
}: {
  answers: ApplicationAnswers;
  config: ApplicantConfig;
  onChange: (patch: Partial<ApplicationAnswers>) => void;
}) {
  return (
    <div className="space-y-6">
      <AiPolicy text={config.aiPolicy} />
      {config.questions.map((question, index) => {
        const field = ANSWER_FIELDS[index]!;
        const id = `app-${field}`;
        return (
          <Field key={field} label={config.questions.length > 1 ? `Question ${index + 1}` : "Short answer"} htmlFor={id} required>
            <p className="text-[15px] font-medium leading-snug text-foreground">{question.prompt}</p>
            <Textarea
              id={id}
              rows={8}
              value={answers[field]}
              aria-describedby={`${id}-count`}
              onChange={(event) => onChange({ [field]: event.target.value })}
              className="min-h-44"
            />
            <WordCount id={`${id}-count`} value={answers[field]} max={question.maxWords} softMin={question.softMinWords} />
          </Field>
        );
      })}
    </div>
  );
}
