"use client";

import { BoardWordmark } from "@/app/(app)/class-board/board-wordmark";
import { Field, FormSection } from "@/components/kit/field";
import { NativeSelect } from "@/components/ui/native-select";
import { NO_SECOND_CHOICE, type ApplicationAnswers } from "@/src/lib/applications/answers";
import type { ApplicantConfig, ManagerPosition } from "@/src/lib/applications/config";
import { formatPacific } from "@/src/lib/applications/format";

type Props = {
  answers: ApplicationAnswers;
  config: ApplicantConfig;
  title: string;
  deadline: string;
  onChange: (patch: Partial<ApplicationAnswers>) => void;
};

/** Manager rounds, step 1: read every position, then pick a 1st and 2nd choice. */
export function ChoicesStep({ answers, config, title, deadline, onChange }: Props) {
  const others = config.positions.filter((position) => position.key !== answers.firstChoice);
  return (
    <div className="space-y-6">
      <PositionsGuide positions={config.positions} title={title} deadline={deadline} />
      <FormSection title="Your choices" cols={2}>
        <Field label="First choice" htmlFor="app-first-choice" required hint="You'll answer this position's questions first.">
          <NativeSelect
            id="app-first-choice"
            value={answers.firstChoice}
            placeholderOption="Choose a position…"
            onChange={(event) => {
              const firstChoice = event.target.value;
              onChange({ firstChoice, secondChoice: answers.secondChoice === firstChoice ? "" : answers.secondChoice });
            }}
          >
            {config.positions.map((position) => (
              <option key={position.key} value={position.key}>
                {position.title}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Second choice" htmlFor="app-second-choice" required hint="We'll consider you for it if your first choice fills up.">
          <NativeSelect id="app-second-choice" value={answers.secondChoice} placeholderOption="Choose…" onChange={(event) => onChange({ secondChoice: event.target.value })}>
            {others.map((position) => (
              <option key={position.key} value={position.key}>
                {position.title}
              </option>
            ))}
            <option value={NO_SECOND_CHOICE}>No second choice</option>
          </NativeSelect>
        </Field>
      </FormSection>
    </div>
  );
}

/** The positions and their duties, with the real deadline: what the old positions doc showed. */
export function PositionsGuide({ positions, title, deadline }: { positions: ManagerPosition[]; title: string; deadline: string }) {
  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b border-border pb-4">
        <div className="space-y-2">
          <BoardWordmark alt="InFocus" className="h-7" />
          <p className="text-lg font-semibold leading-tight tracking-[-0.01em]">{title}: the positions</p>
        </div>
        <p className="text-sm text-muted-foreground">
          Due <span className="font-mono font-medium tabular-nums text-foreground">{formatPacific(deadline)}</span>
        </p>
      </header>
      <div className="grid gap-x-8 gap-y-6 lg:grid-cols-2">
        {positions.map((position) => (
          <PositionCard key={position.key} position={position} />
        ))}
      </div>
    </div>
  );
}

function PositionCard({ position }: { position: ManagerPosition }) {
  return (
    <section className="space-y-2 border-t border-border pt-4" aria-labelledby={`position-${position.key}`}>
      <h3 id={`position-${position.key}`} className="text-base font-semibold">
        {position.title}
      </h3>
      {position.summary ? <p className="text-sm leading-relaxed text-muted-foreground">{position.summary}</p> : null}
      <ul className="space-y-1 text-sm leading-relaxed">
        {position.duties.map((duty, index) => {
          const sub = duty.startsWith("- ");
          return (
            <li key={index} className={sub ? "ml-8 list-[circle]" : "ml-4 list-disc"}>
              {sub ? duty.slice(2) : duty}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
