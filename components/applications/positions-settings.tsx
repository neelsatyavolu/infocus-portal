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
import { SmoothHeight } from "@/components/public-entry/motion";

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
      <SmoothHeight>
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
      </SmoothHeight>
    </Panel>
  );
}

function PositionEditor({ position, onChange, onRemove }: { position: ManagerPosition; onChange: (patch: Partial<ManagerPosition>) => void; onRemove?: () => void }) {
  const [duties, setDuties] = useState(position.duties.join("\n"));
  const id = `pos-${position.key}`;
  const setQuestion = (index: number, patch: Partial<ManagerPosition["questions"][number]>) =>
    onChange({ questions: position.questions.map((question, i) => (i === index ? { ...question, ...patch } : question)) });

  return (
    <div className="space-y-4 rounded-lg bg-well p-4">
      <div className="space-y-2">
        <div className="flex min-h-control-sm items-center justify-between gap-2">
          <h4 className="min-w-0 text-[15px] font-semibold">{position.title || "Untitled position"}</h4>
          {onRemove ? <IconButton label={`Remove ${position.title}`} icon={X} variant="ghost" size="sm" onClick={onRemove} /> : null}
        </div>
        <FormSection cols={2}>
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
      </div>
      <label className="flex items-center gap-3 text-sm">
        <Switch checked={position.asksAvailability} onCheckedChange={(asksAvailability) => onChange({ asksAvailability })} />
        Ask applicants who pick it when they&apos;re usually free (lunch / after school)
      </label>
      <div className="space-y-2">
        <p className="text-[13px] font-medium leading-tight text-muted-foreground">Questions</p>
        {position.questions.map((question, index) => (
          <div key={index} className="grid grid-cols-[minmax(0,1fr)_5rem_auto] gap-2 max-sm:[&>*:first-child]:col-span-3 max-sm:[&>*:nth-child(2)]:col-start-2">
            <Input aria-label={`${position.title} question ${index + 1}`} value={question.prompt} maxLength={500} onChange={(e) => setQuestion(index, { prompt: e.target.value })} />
            <Input
              aria-label={`Word limit for question ${index + 1}`}
              type="number"
              min={10}
              max={1000}
              value={question.maxWords}
              onChange={(e) => setQuestion(index, { maxWords: Math.max(10, Number(e.target.value) || 10) })}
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
