import { cycleNumberInSemester } from "@/src/lib/package-grades";

/** "Cycle 3 · Sports" — the one way a cycle is named in pickers and tabs. Semester 2 (stored 4–6) reads as its Cycles 1–3. */
export function cycleLabel(cycleNumber: number, focus?: string | null) {
  const base = `Cycle ${cycleNumberInSemester(cycleNumber)}`;
  const trimmed = focus?.trim();
  return trimmed ? `${base} · ${trimmed}` : base;
}
