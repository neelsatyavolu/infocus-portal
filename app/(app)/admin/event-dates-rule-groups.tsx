"use client";

import { Plus } from "lucide-react";
import { InlineError } from "@/components/kit/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DEFAULT_EVENTS_POLICY, eventsPolicySchema, type EventsPolicy } from "@/src/lib/policy/events-policy";
import { policyFieldErrors } from "@/src/lib/policy/policy-errors";
import type { ProgramConfig } from "@/src/lib/program-config";
import { RemoveButton } from "./admin-ui";
import { formatAmount } from "./class-rules-form";
import { formatDay } from "./configuration-format";
import { NumberInput, RuleGroup, RuleRow } from "./class-rules-ui";
import { errorAt, instantToPacificLocal, nextDateKey, pacificLocalToInstant } from "./events-rules-form";
import { useRuleDraft } from "./use-rule-draft";

const MAX_INTERVIEW_DAYS = 60;

type Contests = EventsPolicy["contests"];
type InterviewDraft = ReadonlyArray<{ date: string; count: string }>;

const toNumber = (text: string) => (text.trim() === "" ? Number.NaN : Number(text));

/** Checks the whole events policy with this group's part in place; errors come back with "events." paths. */
function check(events: EventsPolicy, serverErrors: ReturnType<typeof useRuleDraft>["serverErrors"]) {
  const parsed = eventsPolicySchema.safeParse(events);
  return { ok: parsed.success, errors: parsed.success ? serverErrors : policyFieldErrors(parsed.error.issues, "events") };
}

/** "14 slots over 6 days". */
function slotsLine(slots: number, days: number) {
  return `${slots} ${slots === 1 ? "slot" : "slots"} over ${formatAmount(days, "days")}`;
}

const interviewDraft = (days: EventsPolicy["interviewDays"]): InterviewDraft =>
  days.map((day) => ({ date: day.date, count: String(day.count) }));

const interviewKey = (draft: InterviewDraft) => JSON.stringify(draft);

/** Admin → Class rules → Interview days: the days and slots a new producer application round starts with. */
export function InterviewDaysRuleGroup({ config, onSaved }: { config: ProgramConfig; onSaved: (next: ProgramConfig) => void }) {
  const { draft, update, dirty, saving, saveState, serverErrors, save } = useRuleDraft(
    interviewDraft(config.events.interviewDays),
    interviewKey
  );
  const defaults = interviewDraft(DEFAULT_EVENTS_POLICY.interviewDays);
  const events = { ...config.events, interviewDays: draft.map((day) => ({ date: day.date, count: toNumber(day.count) })) };
  const { ok, errors } = check(events, serverErrors);
  const totalSlots = events.interviewDays.reduce((sum, day) => sum + (Number.isFinite(day.count) ? day.count : 0), 0);

  function setDay(index: number, patch: Partial<{ date: string; count: string }>) {
    update(draft.map((day, at) => (at === index ? { ...day, ...patch } : day)));
  }

  return (
    <RuleGroup
      id="rules-interview-days"
      title="Interview days"
      description="When a new producer application round is created, it starts with these interview days and slots. Each round can still change its own slots in its settings; changing them here doesn't touch a round that already exists."
      saveState={saveState}
      dirty={dirty}
      invalid={!ok}
      saving={saving}
      atDefault={interviewKey(draft) === interviewKey(defaults)}
      onReset={() => update(defaults)}
      onSave={() => void save({ events }, onSaved, "Interview days saved.")}
    >
      {draft.length === 0 ? (
        <p className="px-4 py-4 text-[13px] text-muted-foreground md:px-5">No interview days. Add one below.</p>
      ) : (
        <ul aria-label="Interview days" className="grid gap-x-6 gap-y-3 px-4 py-4 @2xl:grid-cols-2 @5xl:grid-cols-3 md:px-5">
          {draft.map((day, index) => {
            const name = `Interview day ${index + 1}`;
            const dateError = errorAt(errors, `events.interviewDays.${index}.date`);
            const countError = errorAt(errors, `events.interviewDays.${index}.count`);
            return (
              <li key={index} className="flex min-w-0 flex-col gap-1.5">
                <div className="flex items-center gap-2">
                  <Input
                    type="date"
                    aria-label={`${name} date`}
                    value={day.date}
                    onChange={(event) => setDay(index, { date: event.target.value })}
                    aria-invalid={Boolean(dateError) || undefined}
                    className="min-w-0 flex-1 font-mono tabular-nums aria-[invalid=true]:border-danger"
                  />
                  <Input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={40}
                    aria-label={`${name} slots`}
                    value={day.count}
                    onChange={(event) => setDay(index, { count: event.target.value })}
                    aria-invalid={Boolean(countError) || undefined}
                    className="w-16 text-right font-mono tabular-nums aria-[invalid=true]:border-danger"
                  />
                  <span className="text-sm text-muted-foreground">slots</span>
                  <RemoveButton label={`Remove ${name}`} size="md" onClick={() => update(draft.filter((_, at) => at !== index))} />
                </div>
                {dateError ? <InlineError>Pick a date.</InlineError> : null}
                {countError ? <InlineError>Slots: {countError.charAt(0).toLowerCase() + countError.slice(1)}</InlineError> : null}
              </li>
            );
          })}
        </ul>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 md:px-5">
        <Button
          type="button"
          variant="outline"
          disabled={draft.length >= MAX_INTERVIEW_DAYS}
          onClick={() => update([...draft, { date: nextDateKey(draft[draft.length - 1]?.date), count: "3" }])}
          className="max-sm:w-full"
        >
          <Plus aria-hidden="true" />
          Add a day
        </Button>
        <p className="text-[13px] text-muted-foreground">
          {slotsLine(totalSlots, draft.length)}. 2026–27 default:{" "}
          {slotsLine(DEFAULT_EVENTS_POLICY.interviewDays.reduce((sum, day) => sum + day.count, 0), DEFAULT_EVENTS_POLICY.interviewDays.length)}.
        </p>
      </div>
    </RuleGroup>
  );
}

type MomentKey =
  | "thanksgiving.closesAt"
  | "thanksgiving.hiddenFrom"
  | "thanksgiving.revealAt"
  | "thanksgiving.harvestHourFrom"
  | "thanksgiving.harvestHourTo"
  | "christmas.opensAt"
  | "christmas.closesAt"
  | "christmas.hiddenFrom"
  | "christmas.revealAt";

type ContestRow =
  | { kind: "moment"; key: MomentKey; label: string; description: string; endOfMinute?: boolean }
  | { kind: "days" | "cycle"; key: "thanksgiving.prizeDays" | "thanksgiving.prizeCycle" | "christmas.prizeDays"; label: string; description: string };

const CONTESTS: ReadonlyArray<{ id: "thanksgiving" | "christmas"; title: string; rows: readonly ContestRow[] }> = [
  {
    id: "thanksgiving",
    title: "Thanksgiving leaf contest",
    rows: [
      { kind: "moment", key: "thanksgiving.closesAt", label: "Closes", description: "Whoever is first at this moment wins. Only this contest's year has a leaderboard, prize and Slack post.", endOfMinute: true },
      { kind: "moment", key: "thanksgiving.hiddenFrom", label: "Scores hidden from", description: "From here until the reveal, everyone but the super admin sees only their own points." },
      { kind: "moment", key: "thanksgiving.revealAt", label: "Winner revealed", description: "The winner is announced on the Portal and in Slack, and the prize is granted." },
      { kind: "moment", key: "thanksgiving.harvestHourFrom", label: "Harvest hour window opens", description: "A secret double-points hour starts somewhere in this window." },
      { kind: "moment", key: "thanksgiving.harvestHourTo", label: "Harvest hour window closes", description: "The harvest hour ends by here. Keep it at least an hour after the window opens." },
      { kind: "cycle", key: "thanksgiving.prizeCycle", label: "Prize cycle", description: "The package cycle the winner's group gets its extension on." },
      { kind: "days", key: "thanksgiving.prizeDays", label: "Prize extension", description: "How many days the winner's group gets." }
    ]
  },
  {
    id: "christmas",
    title: "Christmas catching contest",
    rows: [
      { kind: "moment", key: "christmas.opensAt", label: "Opens", description: "When the leaderboard, its sidebar link and the popup first show." },
      { kind: "moment", key: "christmas.closesAt", label: "Closes", description: "Whoever is first at this moment wins.", endOfMinute: true },
      { kind: "moment", key: "christmas.hiddenFrom", label: "Scores hidden from", description: "From here until the reveal, everyone but the super admin sees only their own points." },
      { kind: "moment", key: "christmas.revealAt", label: "Winner revealed", description: "The winner is announced on the Portal and in Slack, and the prize is granted." },
      { kind: "days", key: "christmas.prizeDays", label: "Prize extension", description: "How many days the winner's group gets." }
    ]
  }
];

/** Contest values as typed: moments as Pacific "YYYY-MM-DDTHH:MM", numbers as text. */
type ContestDraft = Readonly<Record<string, string>>;

function readContest(contests: Contests, key: string): string | number {
  const [contest, field] = key.split(".") as ["thanksgiving" | "christmas", string];
  return (contests[contest] as Record<string, string | number>)[field];
}

function contestDraft(contests: Contests): ContestDraft {
  return Object.fromEntries(
    CONTESTS.flatMap((contest) => contest.rows).map((row) => {
      const value = readContest(contests, row.key);
      return [row.key, row.kind === "moment" ? instantToPacificLocal(String(value)) : String(value)];
    })
  );
}

/**
 * Typed values back to the policy. A moment nobody changed keeps its saved instant exactly
 * (seconds included); a changed one is read as Pacific time.
 */
function contestPolicy(draft: ContestDraft, saved: Contests): Contests {
  const next = { thanksgiving: { ...saved.thanksgiving }, christmas: { ...saved.christmas } } as Record<string, Record<string, unknown>>;
  for (const row of CONTESTS.flatMap((contest) => contest.rows)) {
    const [contest, field] = row.key.split(".");
    const text = draft[row.key] ?? "";
    if (row.kind === "moment") {
      const savedValue = String(readContest(saved, row.key));
      next[contest][field] = text === instantToPacificLocal(savedValue) ? savedValue : pacificLocalToInstant(text, row.endOfMinute);
    } else {
      next[contest][field] = toNumber(text);
    }
  }
  return next as unknown as Contests;
}

const contestKey = (draft: ContestDraft) => JSON.stringify(Object.entries(draft).sort());

function defaultContestText(row: ContestRow) {
  const value = readContest(DEFAULT_EVENTS_POLICY.contests, row.key);
  if (row.kind === "moment") {
    const [date, time] = instantToPacificLocal(String(value)).split("T");
    const [hours, minutes] = time.split(":").map(Number);
    return `2026–27 default: ${formatDay(date)}, ${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${hours >= 12 ? "PM" : "AM"}.`;
  }
  return row.kind === "days" ? `2026–27 default: ${formatAmount(Number(value), "days")}.` : `2026–27 default: Cycle ${value}.`;
}

/** Admin → Class rules → Holiday contests: the leaderboard contests' times and prizes, in Pacific time. */
export function ContestsRuleGroup({ config, onSaved }: { config: ProgramConfig; onSaved: (next: ProgramConfig) => void }) {
  const { draft, update, dirty, saving, saveState, serverErrors, save } = useRuleDraft(
    contestDraft(config.events.contests),
    contestKey
  );
  const defaults = contestDraft(DEFAULT_EVENTS_POLICY.contests);
  const events = { ...config.events, contests: contestPolicy(draft, config.events.contests) };
  const { ok, errors } = check(events, serverErrors);

  return (
    <RuleGroup
      id="rules-contests"
      title="Holiday contests"
      description="The Thanksgiving and Christmas leaderboard contests. Times are Pacific. To run a contest next year, move its dates into that year."
      saveState={saveState}
      dirty={dirty}
      invalid={!ok}
      saving={saving}
      atDefault={contestKey(draft) === contestKey(defaults)}
      onReset={() => update(defaults)}
      onSave={() => void save({ events }, onSaved, "Holiday contests saved.")}
    >
      {CONTESTS.map((contest) => [
        <h4
          key={`${contest.id}-title`}
          className="px-4 pb-2 pt-4 text-[11px] font-medium uppercase leading-tight tracking-[0.11em] text-muted-foreground md:px-5"
        >
          {contest.title}
        </h4>,
        ...contest.rows.map((row) => {
          const id = `rule-${row.key.replace(".", "-")}`;
          const raw = errorAt(errors, `events.contests.${row.key}`);
          const error = raw && row.kind === "moment" ? "Pick a date and time." : raw;
          return (
            <RuleRow
              key={row.key}
              htmlFor={id}
              label={row.label}
              description={row.description}
              defaultText={defaultContestText(row)}
              error={error}
            >
              {row.kind === "moment" ? (
                <Input
                  id={id}
                  type="datetime-local"
                  value={draft[row.key] ?? ""}
                  onChange={(event) => update({ ...draft, [row.key]: event.target.value })}
                  aria-invalid={Boolean(error) || undefined}
                  className="w-[16rem] max-w-full font-mono tabular-nums aria-[invalid=true]:border-danger"
                />
              ) : (
                <NumberInput
                  id={id}
                  value={draft[row.key] ?? ""}
                  onChange={(value) => update({ ...draft, [row.key]: value })}
                  unit={row.kind === "days" ? "days" : ""}
                  integer
                  invalid={Boolean(error)}
                />
              )}
            </RuleRow>
          );
        })
      ])}
    </RuleGroup>
  );
}
