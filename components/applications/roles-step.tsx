"use client";

import { Field } from "@/components/kit/field";
import { WordCount } from "@/components/applications/word-count";
import { Textarea } from "@/components/ui/textarea";
import { chosenPositions, positionAnswer, type ApplicationAnswers } from "@/src/lib/applications/answers";
import type { ApplicantConfig } from "@/src/lib/applications/config";

/** Manager rounds: the questions for the applicant's 1st and 2nd choice positions. */
export function RolesStep({
  answers,
  config,
  onPickPositions,
  onChange
}: {
  answers: ApplicationAnswers;
  config: ApplicantConfig;
  onPickPositions: () => void;
  onChange: (patch: Partial<ApplicationAnswers>) => void;
}) {
  const positions = chosenPositions(answers, config);
  if (!positions.length) {
    return (
      <p className="text-sm text-muted-foreground">
        Pick your positions first.{" "}
        <button type="button" onClick={onPickPositions} className="font-medium text-foreground underline underline-offset-2">
          Go to Positions
        </button>
      </p>
    );
  }

  function write(key: string, index: number, value: string) {
    const current = answers.positionAnswers[key] ?? [];
    const next = Array.from({ length: Math.max(current.length, index + 1) }, (_, i) => (i === index ? value : (current[i] ?? "")));
    onChange({ positionAnswers: { ...answers.positionAnswers, [key]: next } });
  }

  return (
    <div className="space-y-8">
      {positions.map((position, rank) => (
        <section key={position.key} className="space-y-5 border-t border-border pt-5 first:border-t-0 first:pt-0">
          <div className="space-y-0.5">
            <p className="text-[11px] font-medium uppercase leading-tight tracking-[0.11em] text-muted-foreground">{rank === 0 ? "First choice" : "Second choice"}</p>
            <h3 className="text-base font-semibold">{position.title}</h3>
          </div>
          {position.questions.map((question, index) => {
            const id = `app-${position.key}-${index}`;
            const value = positionAnswer(answers, position.key, index);
            return (
              <Field key={id} label={`Question ${index + 1}`} htmlFor={id} required>
                <p className="max-w-[70ch] text-[15px] font-medium leading-snug text-foreground">{question.prompt}</p>
                <Textarea id={id} rows={6} value={value} aria-describedby={`${id}-count`} onChange={(event) => write(position.key, index, event.target.value)} className="min-h-36" />
                <WordCount id={`${id}-count`} value={value} max={question.maxWords} />
              </Field>
            );
          })}
        </section>
      ))}
    </div>
  );
}
