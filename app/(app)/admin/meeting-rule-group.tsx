"use client";

import { Input } from "@/components/ui/input";
import { DEFAULT_MEETING_POLICY, meetingPolicySchema, type MeetingPolicy } from "@/src/lib/policy/meeting-policy";
import { policyFieldErrors } from "@/src/lib/policy/policy-errors";
import type { ProgramConfig } from "@/src/lib/program-config";
import { cn } from "@/src/lib/utils";
import { formatAmount } from "./class-rules-form";
import { NumberInput, RuleGroup, RuleRow } from "./class-rules-ui";
import { useRuleDraft } from "./use-rule-draft";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

type MeetingDraft = { weekdays: readonly number[]; time: string; duration: string };

function draftOf(policy: MeetingPolicy): MeetingDraft {
  return { weekdays: [...policy.weekdays].sort(), time: policy.time, duration: String(policy.durationMinutes) };
}

function keyOf(draft: MeetingDraft) {
  return `${[...draft.weekdays].sort().join(",")}|${draft.time}|${draft.duration}`;
}

function toPolicy(draft: MeetingDraft) {
  return {
    weekdays: [...draft.weekdays].sort(),
    time: draft.time,
    durationMinutes: draft.duration.trim() === "" ? Number.NaN : Number(draft.duration)
  };
}

/** "21:15" → "9:15 PM". */
function formatTime(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  const suffix = hours >= 12 ? "PM" : "AM";
  return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${suffix}`;
}

const DEFAULT_DAYS = DEFAULT_MEETING_POLICY.weekdays.map((day) => WEEKDAY_NAMES[day]).join(", ");

/** Admin → Class rules → Producer meeting: which nights, what time (Pacific) and how long. */
export function MeetingRuleGroup({ config, onSaved }: { config: ProgramConfig; onSaved: (next: ProgramConfig) => void }) {
  const { draft, update, dirty, saving, saveState, serverErrors, save } = useRuleDraft(draftOf(config.meetings), keyOf);
  const parsed = meetingPolicySchema.safeParse(toPolicy(draft));
  const local = parsed.success ? [] : policyFieldErrors(parsed.error.issues, "meetings");
  const errorFor = (field: string) =>
    (local.find((error) => error.path.startsWith(`meetings.${field}`)) ??
      serverErrors.find((error) => error.path.startsWith(`meetings.${field}`)))?.message ?? null;
  const daysError = draft.weekdays.length === 0 ? "Pick at least one day." : errorFor("weekdays");

  function toggleDay(day: number) {
    const weekdays = draft.weekdays.includes(day)
      ? draft.weekdays.filter((entry) => entry !== day)
      : [...draft.weekdays, day].sort();
    update({ ...draft, weekdays });
  }

  return (
    <RuleGroup
      id="rules-meetings"
      title="Producer meeting"
      description="The repeating InFocus Producer Meeting. When you save, upcoming meetings and the Google Calendar series move to the new schedule. Meetings someone moved by hand stay where they are."
      saveState={saveState}
      dirty={dirty}
      invalid={!parsed.success}
      saving={saving}
      atDefault={keyOf(draft) === keyOf(draftOf(DEFAULT_MEETING_POLICY))}
      onReset={() => update(draftOf(DEFAULT_MEETING_POLICY))}
      onSave={() => void save({ meetings: toPolicy(draft) }, onSaved, "Producer meeting saved.")}
    >
      <RuleRow
        label="Meeting days"
        description="The nights the meeting runs each week. It skips breaks after finals."
        defaultText={`2026–27 default: ${DEFAULT_DAYS}.`}
        error={daysError}
      >
        <div role="group" aria-label="Meeting days" className="flex flex-wrap gap-1">
          {WEEKDAYS.map((label, day) => {
            const on = draft.weekdays.includes(day);
            return (
              <button
                key={label}
                type="button"
                aria-pressed={on}
                aria-label={WEEKDAY_NAMES[day]}
                onClick={() => toggleDay(day)}
                className={cn(
                  "h-10 w-11 rounded-md border text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-9",
                  on
                    ? "border-transparent bg-primary text-primary-foreground hover:bg-[var(--brand-fill-hover)]"
                    : "border-input text-muted-foreground hover:bg-[var(--ink-3)] hover:text-foreground"
                )}
              >
                {label}
              </button>
            );
          })}
        </div>
      </RuleRow>
      <RuleRow
        htmlFor="rule-meetings-time"
        label="Start time"
        description="Pacific time."
        defaultText={`2026–27 default: ${formatTime(DEFAULT_MEETING_POLICY.time)}.`}
        error={errorFor("time")}
      >
        <Input
          id="rule-meetings-time"
          type="time"
          step={60}
          value={draft.time}
          onChange={(event) => update({ ...draft, time: event.target.value })}
          aria-invalid={Boolean(errorFor("time")) || undefined}
          className="w-[8.5rem] font-mono tabular-nums aria-[invalid=true]:border-danger"
        />
        {/* Lines the box up with the number boxes, whose unit column follows them. */}
        <span className="hidden w-10 sm:block" aria-hidden="true" />
      </RuleRow>
      <RuleRow
        htmlFor="rule-meetings-length"
        label="Length"
        description="How long each meeting is on the calendar."
        defaultText={`2026–27 default: ${formatAmount(DEFAULT_MEETING_POLICY.durationMinutes, "minutes")}.`}
        error={errorFor("durationMinutes")}
      >
        <NumberInput
          id="rule-meetings-length"
          value={draft.duration}
          onChange={(duration) => update({ ...draft, duration })}
          unit="minutes"
          integer
          invalid={Boolean(errorFor("durationMinutes"))}
        />
      </RuleRow>
    </RuleGroup>
  );
}
