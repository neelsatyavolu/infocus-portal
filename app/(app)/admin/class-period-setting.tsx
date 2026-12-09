"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { SaveState, type SaveStateValue } from "@/components/kit/status-tag";
import { NativeSelect } from "@/components/ui/native-select";
import { SettingsCell } from "@/components/settings-layout";
import { addDaysToDateKey } from "@/src/lib/show-assignment";
import { MAX_CLASS_PERIOD, MIN_CLASS_PERIOD, type ClassBreak, type ProgramConfig } from "@/src/lib/program-config";
import { formatDay } from "./configuration-format";

/** How long "Saved" stays beside the select after a change. */
const SAVED_MS = 4000;
const PERIODS = Array.from({ length: MAX_CLASS_PERIOD - MIN_CLASS_PERIOD + 1 }, (_, index) => MIN_CLASS_PERIOD + index);

/** "Meetings stop after the final on Tue, Dec 15, 2026 and come back the night of Mon, Jan 4, 2027." */
function breakLine(entry: ClassBreak) {
  const back = entry.resume
    ? `come back the night of ${formatDay(addDaysToDateKey(entry.resume, -1))}, before class on ${formatDay(entry.resume)}`
    : "come back once Paly's calendar lists the next class";
  return `Final ${formatDay(entry.final)}: producer meetings stop after it and ${back}.`;
}

/**
 * Admin → School calendar: which period InFocus is on Paly's bell schedule. Saves on change and
 * re-reads Paly's calendar, since class times, no-class days and meeting breaks follow it.
 */
export function ClassPeriodSetting({
  config,
  onSaved
}: {
  config: ProgramConfig;
  onSaved: (next: ProgramConfig) => Promise<void> | void;
}) {
  const [saveState, setSaveState] = useState<SaveStateValue>("idle");

  useEffect(() => {
    if (saveState !== "saved") return;
    const timer = window.setTimeout(() => setSaveState("idle"), SAVED_MS);
    return () => window.clearTimeout(timer);
  }, [saveState]);

  async function save(value: string) {
    const classPeriod = Number(value);
    setSaveState("saving");
    try {
      const response = await fetch("/api/platform/program-config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ classPeriod })
      });
      const body = (await response.json().catch(() => ({}))) as { data?: ProgramConfig; error?: { message?: string } };
      if (!response.ok || !body.data) throw new Error(body.error?.message ?? "Could not save the class period.");
      await onSaved(body.data);
      setSaveState("saved");
      toast.success(`InFocus is now Period ${classPeriod}.`);
    } catch (error) {
      setSaveState("error");
      toast.error(error instanceof Error ? error.message : "Could not save the class period.");
    }
  }

  const upcoming = config.classBreaks.filter((entry) => !entry.resume || entry.resume >= todayKey());

  return (
    <SettingsCell
      title="InFocus class period"
      description={
        <>
          The period InFocus meets in on Paly&apos;s bell schedule. The Class Board&apos;s class timer, show-filming
          reminders, no-class days and producer meeting breaks are all read for this period. Change it only if the
          class moves to a different period.
          {upcoming.length > 0 ? (
            <span className="mt-1.5 block space-y-0.5">
              {upcoming.map((entry) => (
                <span key={entry.final} className="block">
                  {breakLine(entry)}
                </span>
              ))}
            </span>
          ) : null}
        </>
      }
      htmlFor="class-period"
    >
      <div className="flex items-center gap-2">
        <NativeSelect
          id="class-period"
          value={String(config.classPeriod)}
          onChange={(event) => void save(event.target.value)}
          disabled={saveState === "saving"}
          wrapperClassName="w-40"
        >
          {PERIODS.map((period) => (
            <option key={period} value={String(period)}>
              Period {period}
            </option>
          ))}
        </NativeSelect>
        <SaveState state={saveState} />
      </div>
    </SettingsCell>
  );
}

function todayKey() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(new Date());
}
