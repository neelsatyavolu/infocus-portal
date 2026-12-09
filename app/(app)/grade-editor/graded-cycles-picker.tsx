"use client";

import { useState } from "react";
import { ListChecks } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cycleNumberInSemester } from "@/src/lib/package-grades";
import { cn } from "@/src/lib/utils";
import type { CycleTab } from "./grade-editor-types";

/**
 * Executive-only: picks which of this semester's cycles count toward an associate producer's
 * grade. No picks = the automatic rule: their best `grading.packages.associateRequired` cycles
 * (2 in S1, 3 in S2 by default; Admin → Class rules). Picks from the other semester are kept when saving.
 */
export function GradedCyclesPicker({
  name,
  cycles,
  gradedCycles,
  onSave
}: {
  name: string;
  cycles: CycleTab[];
  gradedCycles: number[] | null;
  onSave: (cycleNumbers: number[]) => Promise<void>;
}) {
  const semesterNumbers = cycles.map((cycle) => cycle.cycleNumber);
  const currentPicks = (gradedCycles ?? []).filter((cycleNumber) => semesterNumbers.includes(cycleNumber));
  const otherPicks = (gradedCycles ?? []).filter((cycleNumber) => !semesterNumbers.includes(cycleNumber));
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<number[]>(currentPicks);
  const [saving, setSaving] = useState(false);
  const custom = currentPicks.length > 0;

  function handleOpenChange(next: boolean) {
    if (next) setSelected(currentPicks);
    setOpen(next);
  }

  function toggle(cycleNumber: number, checked: boolean) {
    setSelected((current) =>
      checked ? [...current, cycleNumber] : current.filter((value) => value !== cycleNumber)
    );
  }

  async function save(picks: number[]) {
    setSaving(true);
    try {
      await onSave([...otherPicks, ...picks]);
      setOpen(false);
    } finally {
      setSaving(false);
    }
  }

  const summary = custom
    ? `Graded on ${currentPicks
        .slice()
        .sort((a, b) => a - b)
        .map((cycleNumber) => `Cycle ${cycleNumberInSemester(cycleNumber)}`)
        .join(", ")}`
    : "Graded on their best cycles (automatic)";

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`Choose graded cycles for ${name}. ${summary}`}
          title={summary}
          className={cn(
            "grid size-5 shrink-0 place-items-center rounded-sm text-muted-foreground transition-colors hover:bg-[var(--ink-3)] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-3.5",
            custom && "text-[var(--brand-green)]"
          )}
        >
          <ListChecks aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-60 p-3">
        <p className="text-sm font-semibold text-foreground">Graded cycles</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Only the checked cycles count for {name}. A checked cycle with no Final Cut is a 0 after its deadline.
        </p>
        <div className="mt-2 flex flex-col">
          {cycles.map((cycle) => (
            <Checkbox
              key={cycle.cycleNumber}
              checked={selected.includes(cycle.cycleNumber)}
              onCheckedChange={(checked) => toggle(cycle.cycleNumber, checked)}
              disabled={saving}
            >
              Cycle {cycleNumberInSemester(cycle.cycleNumber)}
              {cycle.focus ? <span className="text-muted-foreground"> · {cycle.focus}</span> : null}
            </Checkbox>
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between gap-2">
          <Button type="button" variant="ghost" size="sm" disabled={saving || !custom} onClick={() => void save([])}>
            Use automatic
          </Button>
          <Button type="button" size="sm" disabled={saving || selected.length === 0} onClick={() => void save(selected)}>
            {saving ? "Saving…" : "Save"}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
