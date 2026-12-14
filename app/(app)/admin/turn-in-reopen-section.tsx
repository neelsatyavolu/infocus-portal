"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { SettingsPanel, SettingsPanelBody, SettingsSection } from "@/components/settings-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { cycleNumberInSemester } from "@/src/lib/package-grades";
import { formatTurnInDay } from "@/src/lib/work-turn-in";
import { ROW_ACTION_CLASS } from "./admin-ui";
import { errorText, getData } from "./admin-types";

type ReopenPackage = {
  id: string;
  cycleNumber: number;
  groupTopic: string;
  members: string[];
  reopenedUntil: string | null;
  rejected: boolean;
};

type ReopenData = { closedAfter: string | null; packages: ReopenPackage[] };

const HOUR_MS = 60 * 60 * 1000;
const LENGTHS = [
  { value: "12", label: "12 hours" },
  { value: "24", label: "24 hours" },
  { value: "48", label: "48 hours" },
  { value: "72", label: "3 days" },
  { value: "168", label: "7 days" },
  { value: "custom", label: "Until a date and time…" }
] as const;

function packageLabel(entry: ReopenPackage) {
  return `Cycle ${cycleNumberInSemester(entry.cycleNumber)} · ${entry.groupTopic}`;
}

function formatUntil(iso: string) {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(iso));
}

function fetchReopen() {
  return getData<ReopenData>("/api/admin/turn-in-reopen");
}

async function postReopen(rowId: string, until: string | null) {
  const response = await fetch("/api/admin/turn-in-reopen", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ rowId, until })
  });
  const payload = (await response.json()) as { error?: { message?: string } };
  if (!response.ok) throw new Error(payload.error?.message ?? "Could not update turn-in.");
}

/**
 * Admin → Overview: after the semester's last turn-in day, reopen turn-in for one package for a
 * while (uploads and brainstorm changes), without reopening it for everyone. Hidden while open.
 */
export function TurnInReopenSection() {
  const [data, setData] = useState<ReopenData | null>(null);
  const [rowId, setRowId] = useState("");
  const [length, setLength] = useState<string>("24");
  const [customUntil, setCustomUntil] = useState("");
  const [saving, setSaving] = useState<string | null>(null);

  async function load() {
    try {
      setData(await fetchReopen());
    } catch (error) {
      toast.error(errorText(error, "Could not load turn-in."));
    }
  }

  useEffect(() => {
    let live = true;
    fetchReopen()
      .then((next) => {
        if (live) setData(next);
      })
      .catch((error: unknown) => toast.error(errorText(error, "Could not load turn-in.")));
    return () => {
      live = false;
    };
  }, []);

  if (!data?.closedAfter) return null;

  const active = data.packages.filter((entry) => entry.reopenedUntil);
  const choices = data.packages.filter((entry) => !entry.rejected);

  function untilIso() {
    if (length !== "custom") return new Date(Date.now() + Number(length) * HOUR_MS).toISOString();
    const custom = customUntil ? new Date(customUntil) : null;
    return custom && !Number.isNaN(custom.getTime()) ? custom.toISOString() : null;
  }

  async function update(targetId: string, until: string | null, success: string) {
    setSaving(targetId);
    try {
      await postReopen(targetId, until);
      toast.success(success);
      if (until) setRowId("");
      await load();
    } catch (error) {
      toast.error(errorText(error, "Could not update turn-in."));
    } finally {
      setSaving(null);
    }
  }

  function reopen() {
    const until = untilIso();
    if (!rowId) return toast.error("Pick a package.");
    if (!until) return toast.error("Pick when the reopen ends.");
    void update(rowId, until, `Turn-in reopened until ${formatUntil(until)}.`);
  }

  return (
    <SettingsSection
      id="turn-in-reopen"
      title="Reopen turn-in"
      description={`Turn-in closed after ${formatTurnInDay(data.closedAfter)}. Let one package upload again for a while; everyone else stays closed.`}
    >
      <SettingsPanel>
        <SettingsPanelBody className="grid gap-3 @3xl:grid-cols-[minmax(0,1fr)_12rem_auto] @3xl:items-center">
          <NativeSelect
            aria-label="Package"
            placeholderOption="Choose a package…"
            value={rowId}
            onChange={(event) => setRowId(event.target.value)}
          >
            {choices.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {packageLabel(entry)}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect aria-label="How long" value={length} onChange={(event) => setLength(event.target.value)}>
            {LENGTHS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </NativeSelect>
          <Button type="button" className={ROW_ACTION_CLASS} disabled={saving !== null || !rowId} onClick={reopen}>
            Reopen
          </Button>
          {length === "custom" ? (
            <Input
              type="datetime-local"
              aria-label="Reopen until"
              value={customUntil}
              onChange={(event) => setCustomUntil(event.target.value)}
              className="@3xl:col-start-2"
            />
          ) : null}
        </SettingsPanelBody>
        {active.map((entry) => (
          <div key={entry.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 md:px-5">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-foreground">{packageLabel(entry)}</p>
              <p className="truncate text-[13px] text-muted-foreground">
                Open until {formatUntil(entry.reopenedUntil!)}
                {entry.members.length > 0 ? ` · ${entry.members.join(", ")}` : null}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              className={ROW_ACTION_CLASS}
              disabled={saving !== null}
              onClick={() => void update(entry.id, null, "Turn-in closed again for that package.")}
            >
              End now
            </Button>
          </div>
        ))}
      </SettingsPanel>
    </SettingsSection>
  );
}
