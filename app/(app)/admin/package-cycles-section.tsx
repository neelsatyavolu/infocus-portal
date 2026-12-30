"use client";

import { FormEvent, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SettingsCell, SettingsGrid, SettingsPanel, SettingsSection } from "@/components/settings-layout";
import { MAX_CYCLES_IN_SEMESTER, MIN_CYCLES_IN_SEMESTER, type CycleCounts } from "@/src/lib/cycle-counts";
import { ClassBoardCycleSetting } from "./class-board-cycle-setting";
import { SkipStage2Setting } from "./skip-stage-2-setting";

type CycleCountsProps = { cycleCounts: CycleCounts; onCycleCountsChange: (value: CycleCounts) => void };

/** Admin → Package Cycles: cycles in each semester, the Class Board's cycle and Skip Stage 2. */
export function PackageCyclesSection(props: CycleCountsProps) {
  return (
    <SettingsSection id="package-cycles" title="Package Cycles">
      <PackageCyclesPanel {...props} />
    </SettingsSection>
  );
}

function clampCount(value: string) {
  const count = Math.round(Number(value) || MIN_CYCLES_IN_SEMESTER);
  return Math.min(MAX_CYCLES_IN_SEMESTER, Math.max(MIN_CYCLES_IN_SEMESTER, count));
}

/** The Package Cycles settings without the section heading (the guided setup's first step). */
export function PackageCyclesPanel({ cycleCounts, onCycleCountsChange }: CycleCountsProps) {
  const [saving, setSaving] = useState(false);

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);

    try {
      const response = await fetch("/api/platform/program-settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cycleCounts })
      });
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload?.error?.message ?? "Failed to save the cycle counts.");
      }

      toast.success("Cycles per semester updated.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save the cycle counts.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <SettingsPanel>
      <SettingsGrid columns={3}>
        <SettingsCell
          title="Cycles per semester"
          description={`Up to ${MAX_CYCLES_IN_SEMESTER} each. Drives the progress sheet, cycle tabs, the packages grade category and the queue's overflow projection. Semester 2's cycles turn on after semester 1's last turn-in day.`}
        >
          <form onSubmit={save} className="flex flex-wrap items-end gap-3">
            {(["semester1", "semester2"] as const).map((key, index) => (
              <label key={key} className="grid gap-1.5 text-[13px] text-muted-foreground">
                Semester {index + 1}
                <Input
                  type="number"
                  min={MIN_CYCLES_IN_SEMESTER}
                  max={MAX_CYCLES_IN_SEMESTER}
                  value={cycleCounts[key]}
                  onChange={(event) => onCycleCountsChange({ ...cycleCounts, [key]: clampCount(event.target.value) })}
                  className="w-20"
                />
              </label>
            ))}
            <Button type="submit" variant="outline" className="h-field" disabled={saving}>
              {saving ? "Saving…" : "Save"}
            </Button>
          </form>
        </SettingsCell>
        <ClassBoardCycleSetting />
        <SkipStage2Setting />
      </SettingsGrid>
    </SettingsPanel>
  );
}
