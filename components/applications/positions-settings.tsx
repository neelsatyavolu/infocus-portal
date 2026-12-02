"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Field, FormSection } from "@/components/kit/field";
import { IconButton } from "@/components/kit/icon-button";
import { Panel } from "@/components/kit/panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { MAX_POSITIONS, type ManagerPosition } from "@/src/lib/applications/config";

const MAX_QUESTIONS = 4;

/** Manager rounds: the positions applicants read and choose from, with each one's questions. */
export function PositionsSettings({ positions, onChange }: { positions: ManagerPosition[]; onChange: (positions: ManagerPosition[]) => void }) {
  const update = (index: number, patch: Partial<ManagerPosition>) => onChange(positions.map((position, i) => (i === index ? { ...position, ...patch } : position)));
  return (
    <Panel
      title="Positions"
      count={positions.length}
      description="Applicants read these on the first step, then pick a 1st and 2nd choice and answer that position's questions. If you add, remove or rename a position, update the Decision desk picks and Decisions below to match."
    >
      <div className="space-y-4">
        {positions.map((position, index) => (
          <PositionEditor
            key={position.key}
            position={position}
            onChange={(patch) => update(index, patch)}
            onRemove={positions.length > 1 ? () => onChange(positions.filter((_, i) => i !== index)) : undefined}
          />
        ))}
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={positions.length >= MAX_POSITIONS}
          onClick={() =>
            onChange([
              ...positions,
              { key: `position_${Date.now().toString(36)}`, title: "New position", summary: "", duties: [], questions: [{ prompt: "Why do you want this position?", maxWords: 100 }], asksAvailability: false }
            ])
          }
        >
          <Plus aria-hidden />
          Add position
        </Button>
      </div>
    </Panel>
  );
}

function PositionEditor({ position, onChange, onRemove }: { position: ManagerPosition; onChange: (patch: Partial<ManagerPosition>) => void; onRemove?: () => void }) {
  const [duties, setDuties] = useState(position.duties.join("\n"));
  const id = `pos-${position.key}`;
  const setQuestion = (index: number, patch: Partial<ManagerPosition["questions"][number]>) =>
    onChange({ questions: position.questions.map((question, i) => (i === index ? { ...question, ...patch } : question)) });

  return (
    <div className="space-y-4 rounded-md border border-border p-3">
      <div className="flex items-start gap-2">
        <FormSection cols={2} className="flex-1">
          <Field label="Title" htmlFor={`${id}-title`} required>
            <Input id={`${id}-title`} value={position.title} maxLength={80} onChange={(e) => onChange({ title: e.target.value })} />
          </Field>
          <Field label="One-line summary" htmlFor={`${id}-summary`}>
            <Input id={`${id}-summary`} value={position.summary} maxLength={500} onChange={(e) => onChange({ summary: e.target.value })} />
          </Field>
          <Field label="Duties" htmlFor={`${id}-duties`} span={2} hint='One per line. Start a line with "- " to make it a sub-point of the line above.'>
            <Textarea
              id={`${id}-duties`}
              rows={6}
              value={duties}
              onChange={(e) => {
                setDuties(e.target.value);
                onChange({ duties: e.target.value.split("\n").map((line) => line.trimEnd()).filter((line) => line.trim()) });
              }}
            />
          </Field>
        </FormSection>
        {onRemove ? <IconButton label={`Remove ${position.title}`} icon={X} variant="ghost" onClick={onRemove} /> : null}
      </div>
      <label className="flex items-center gap-3 text-sm">
        <Switch checked={position.asksAvailability} onCheckedChange={(asksAvailability) => onChange({ asksAvailability })} />
        Ask applicants who pick it when they&apos;re usually free (lunch / after school)
      </label>
      <div className="space-y-2">
        <p className="text-[11px] font-medium uppercase leading-tight tracking-[0.11em] text-muted-foreground">Questions</p>
        {position.questions.map((question, index) => (
          <div key={index} className="grid gap-2 sm:grid-cols-[1fr_6rem_auto]">
            <Input aria-label={`${position.title} question ${index + 1}`} value={question.prompt} maxLength={500} onChange={(e) => setQuestion(index, { prompt: e.target.value })} />
            <Input
              aria-label={`Word limit for question ${index + 1}`}
              type="number"
              min={10}
              max={1000}
              value={question.maxWords}
              onChange={(e) => setQuestion(index, { maxWords: Math.max(10, Number(e.target.value) || 10) })}
              className="font-mono tabular-nums"
            />
            <IconButton
              label={`Remove question ${index + 1}`}
              icon={X}
              variant="ghost"
              disabled={position.questions.length <= 1}
              onClick={() => onChange({ questions: position.questions.filter((_, i) => i !== index) })}
            />
          </div>
        ))}
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={position.questions.length >= MAX_QUESTIONS}
          onClick={() => onChange({ questions: [...position.questions, { prompt: "New question", maxWords: 150 }] })}
        >
          <Plus aria-hidden />
          Add question
        </Button>
      </div>
    </div>
  );
}
