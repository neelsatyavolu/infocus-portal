"use client";

import { STUDENT_CYCLE_COOKIE } from "@/src/lib/package-cycle-gates";
import { cn } from "@/src/lib/utils";

const CYCLE_COOKIE_MAX_AGE = 60 * 60 * 24 * 90;

/**
 * Picks which cycle the student's tabs show (the server honors it only while they may switch),
 * then reloads (also the assistant's switch_cycle card) so every stage page, the menu and the in-memory page copies load that cycle.
 */
export function switchCycle(cycleNumber: number) {
  const secure = window.location.protocol === "https:" ? "; secure" : "";
  document.cookie = `${STUDENT_CYCLE_COOKIE}=${cycleNumber}; path=/; max-age=${CYCLE_COOKIE_MAX_AGE}; samesite=lax${secure}`;
  window.location.reload();
}

/** "Cycle 1 | Cycle 2 | Cycle 3": the cycles this semester a student was on, or still owes a Final Cut for. */
export function CycleSwitch({ choices, current }: { choices: number[]; current: number | null }) {
  return (
    <div role="group" aria-label="Cycle to work on" className="flex flex-wrap gap-0.5">
      {choices.map((cycleNumber) => {
        const selected = cycleNumber === current;
        return (
          <button
            key={cycleNumber}
            type="button"
            aria-pressed={selected}
            disabled={selected}
            onClick={() => switchCycle(cycleNumber)}
            className={cn(
              "min-h-10 rounded-sm px-1.5 py-0.5 text-[11px] font-medium uppercase tracking-[0.11em] transition-colors",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              selected
                ? "bg-[var(--ink-3)] text-foreground"
                : "text-muted-foreground hover:bg-[var(--ink-3)] hover:text-foreground"
            )}
          >
            {`Cycle ${cycleNumber}`}
          </button>
        );
      })}
    </div>
  );
}
