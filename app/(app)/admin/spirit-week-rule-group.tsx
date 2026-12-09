"use client";

import { Plus } from "lucide-react";
import { InlineError } from "@/components/kit/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { DEFAULT_EVENTS_POLICY, eventsPolicySchema } from "@/src/lib/policy/events-policy";
import { policyFieldErrors } from "@/src/lib/policy/policy-errors";
import type { ProgramConfig } from "@/src/lib/program-config";
import { cn } from "@/src/lib/utils";
import { COLUMN_LABEL_CLASS, RemoveButton } from "./admin-ui";
import { RULE_ROW_PAD, RuleGroup, RuleRow } from "./class-rules-ui";
import { formatDay } from "./configuration-format";
import {
  errorAt,
  moveSpiritDay,
  nextDateKey,
  spiritWeekDraft,
  spiritWeekPolicy,
  type SpiritWeekDraft
} from "./events-rules-form";
import { useRuleDraft } from "./use-rule-draft";

const MAX_DAYS = 10;

/** Date | theme | brunch filmers | remove from @3xl; narrower rows stack. */
const DAY_GRID =
  "grid grid-cols-[minmax(0,1fr)_2.5rem] gap-x-3 gap-y-2 @3xl:grid-cols-[10rem_minmax(0,1fr)_10rem_2.5rem] @3xl:items-center";

const keyOf = (draft: SpiritWeekDraft) => JSON.stringify(draft);

/** Admin → Class rules → Spirit Week: each day's date and theme, brunch filmer days and the night rally. */
export function SpiritWeekRuleGroup({ config, onSaved }: { config: ProgramConfig; onSaved: (next: ProgramConfig) => void }) {
  const { draft, update, dirty, saving, saveState, serverErrors, save } = useRuleDraft(
    spiritWeekDraft(config.events.spiritWeek),
    keyOf
  );
  const defaults = spiritWeekDraft(DEFAULT_EVENTS_POLICY.spiritWeek);
  const events = { ...config.events, spiritWeek: spiritWeekPolicy(draft) };
  const parsed = eventsPolicySchema.safeParse(events);
  const errors = parsed.success ? serverErrors : policyFieldErrors(parsed.error.issues, "events");
  const dayError = (index: number, field: "date" | "theme") => errorAt(errors, `events.spiritWeek.days.${index}.${field}`);

  function setDay(index: number, patch: Partial<{ theme: string; brunch: boolean }>) {
    update({ ...draft, days: draft.days.map((day, at) => (at === index ? { ...day, ...patch } : day)) });
  }

  function removeDay(index: number) {
    const removed = draft.days[index]?.date;
    update({
      days: draft.days.filter((_, at) => at !== index),
      nightRally: draft.nightRally === removed ? "" : draft.nightRally
    });
  }

  function addDay() {
    const last = draft.days[draft.days.length - 1];
    update({ ...draft, days: [...draft.days, { date: nextDateKey(last?.date), theme: "", brunch: false }] });
  }

  return (
    <RuleGroup
      id="rules-spirit-week"
      title="Spirit Week"
      description="Each day's dress-up theme shows on the master calendar and in the teleprompter's show recaps, and each day gets crew lists (lunch filmers, editors). Brunch filmer days get their own brunch crew; on the other days the lunch filmers also film brunch."
      saveState={saveState}
      dirty={dirty}
      invalid={!parsed.success}
      saving={saving}
      atDefault={keyOf(draft) === keyOf(defaults)}
      onReset={() => update(defaults)}
      onSave={() => void save({ events }, onSaved, "Spirit Week saved.")}
    >
      <div>
        <div aria-hidden="true" className={cn(DAY_GRID, "hidden border-b border-border px-4 py-2 @3xl:grid md:px-5")}>
          <span className={COLUMN_LABEL_CLASS}>Date</span>
          <span className={COLUMN_LABEL_CLASS}>Theme</span>
          <span className={COLUMN_LABEL_CLASS}>Brunch filmers</span>
          <span />
        </div>
        {draft.days.length === 0 ? (
          <p className={cn(RULE_ROW_PAD, "text-[13px] text-muted-foreground")}>No Spirit Week days. Add one below.</p>
        ) : (
          <ul aria-label="Spirit Week days" className="divide-y divide-border">
            {draft.days.map((day, index) => {
              const name = `Day ${index + 1}`;
              const dateError = dayError(index, "date");
              const themeError = dayError(index, "theme");
              return (
                <li key={index} className={cn(DAY_GRID, "px-4 py-3 md:px-5")}>
                  <label className="col-start-1 row-start-1 flex min-w-0 flex-col gap-1.5">
                    <span className={cn(COLUMN_LABEL_CLASS, "@3xl:sr-only")}>{name} date</span>
                    <Input
                      type="date"
                      value={day.date}
                      onChange={(event) => update(moveSpiritDay(draft, index, event.target.value))}
                      aria-invalid={Boolean(dateError) || undefined}
                      className="w-full font-mono tabular-nums aria-[invalid=true]:border-danger"
                    />
                    {dateError ? <InlineError>Pick a date.</InlineError> : null}
                  </label>
                  <label className="col-span-2 flex min-w-0 flex-col gap-1.5 @3xl:col-span-1 @3xl:row-start-1">
                    <span className={cn(COLUMN_LABEL_CLASS, "@3xl:sr-only")}>{name} theme</span>
                    <Input
                      value={day.theme}
                      maxLength={80}
                      placeholder="Theme, like Class colors"
                      onChange={(event) => setDay(index, { theme: event.target.value })}
                      aria-invalid={Boolean(themeError) || undefined}
                      className="w-full aria-[invalid=true]:border-danger"
                    />
                    {themeError ? <InlineError>{themeError === "Fill this in." ? "Name the theme." : themeError}</InlineError> : null}
                  </label>
                  <div className="col-span-2 @3xl:col-span-1 @3xl:row-start-1">
                    <Checkbox checked={day.brunch} onCheckedChange={(brunch) => setDay(index, { brunch })}>
                      <span className="@3xl:sr-only">Brunch filmers</span>
                      <span className="sr-only"> on {name}</span>
                    </Checkbox>
                  </div>
                  <div className="col-start-2 row-start-1 flex items-end justify-end self-end @3xl:col-start-4 @3xl:self-center">
                    <RemoveButton label={`Remove ${name}`} size="md" onClick={() => removeDay(index)} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <div className="border-t border-border px-4 py-3 md:px-5">
          <Button
            type="button"
            variant="outline"
            disabled={draft.days.length >= MAX_DAYS}
            onClick={addDay}
            className="max-sm:w-full"
          >
            <Plus aria-hidden="true" />
            Add a day
          </Button>
          {errorAt(errors, "events.spiritWeek.days") && !draft.days.some((_, index) => dayError(index, "date") || dayError(index, "theme")) ? (
            <InlineError className="mt-2">{errorAt(errors, "events.spiritWeek.days")}</InlineError>
          ) : null}
        </div>
      </div>
      <RuleRow
        htmlFor="rule-night-rally"
        label="Night rally"
        description="The night rally gets its own filmers."
        defaultText={`2026–27 default: ${DEFAULT_EVENTS_POLICY.spiritWeek.nightRallyDate ? formatDay(DEFAULT_EVENTS_POLICY.spiritWeek.nightRallyDate) : "none"}.`}
      >
        <NativeSelect
          id="rule-night-rally"
          value={draft.nightRally}
          onChange={(event) => update({ ...draft, nightRally: event.target.value })}
          wrapperClassName="w-64 max-w-full"
        >
          <option value="">No night rally</option>
          {draft.days
            .filter((day) => day.date)
            .map((day, index) => (
              <option key={`${day.date}-${index}`} value={day.date}>
                {formatDay(day.date)}
                {day.theme.trim() ? ` · ${day.theme.trim()}` : ""}
              </option>
            ))}
        </NativeSelect>
      </RuleRow>
    </RuleGroup>
  );
}
