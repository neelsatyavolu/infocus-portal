import { cycleNumberInSemester } from "@/src/lib/package-grades";

/** "Cycle 03 · Sports" — the one way a cycle is named in pickers and tabs. Semester 2 (stored 4–6) reads as its Cycles 01–03. */
export function cycleLabel(cycleNumber: number, focus?: string | null) {
  const base = `Cycle ${String(cycleNumberInSemester(cycleNumber)).padStart(2, "0")}`;
  const trimmed = focus?.trim();
  return trimmed ? `${base} · ${trimmed}` : base;
}
