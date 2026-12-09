export const PACKAGE_CYCLE_NUMBERS = [1, 2, 3, 4] as const;

/** Last cycle number that belongs to semester 1. Cycle 4+ is semester 2 only. */
export const LAST_S1_CYCLE_NUMBER = 3;

export function cycleSemesterTerm(cycleNumber: number): 1 | 2 {
  return cycleNumber <= LAST_S1_CYCLE_NUMBER ? 1 : 2;
}

/**
 * Semester 2's cycles as stored (4–6). Cycle Dates always lists them so their dates can be
 * planned early; the rest of the Portal shows them only once cyclesPerSemester reaches them.
 */
export const SEMESTER_TWO_CYCLE_NUMBERS = [4, 5, 6] as const;

/** The number a cycle shows within its semester: stored cycle 4 is semester 2's Cycle 1. */
export function cycleNumberInSemester(cycleNumber: number) {
  return cycleSemesterTerm(cycleNumber) === 2 ? cycleNumber - LAST_S1_CYCLE_NUMBER : cycleNumber;
}

export function parseSemesterTerm(label: string): 1 | 2 | null {
  const match = label.match(/\bS([12])\b/i);
  if (!match) return null;
  return Number(match[1]) === 2 ? 2 : 1;
}

/** Cycle editor field: true quality score out of 50. */
export const MAX_EFFORT_POINTS = 50;
/** Unused in 2026-27. Kept so older rows still serialize. */
export const MAX_TEAMWORK_POINTS = 15;
export const MAX_TOTAL_POINTS = MAX_EFFORT_POINTS;

/** Stored cycle numbers in semester `term`, as a Prisma filter: S1 is 1–3, S2 is 4 and up. */
export function semesterCycleNumberFilter(term: 1 | 2) {
  return term === 1 ? { gte: 1, lte: LAST_S1_CYCLE_NUMBER } : { gt: LAST_S1_CYCLE_NUMBER };
}

/** The requested stored cycle when it is in semester `term`, else that semester's first cycle. */
export function cycleNumberInTerm(value: string | null, term: 1 | 2) {
  const first = term === 1 ? 1 : LAST_S1_CYCLE_NUMBER + 1;
  const parsed = Number(value);
  if (!value || !Number.isInteger(parsed) || parsed < 1) return first;
  return cycleSemesterTerm(parsed) === term ? parsed : first;
}

export function gradeTotal(effortPoints: number, _teamworkPoints = 0) {
  return effortPoints;
}

/** A final cut score as a percent of `maxPoints` (the policy's final cut points; 50 by default). */
export function gradePercentage(total: number, maxPoints: number = MAX_TOTAL_POINTS) {
  return Number(((total / maxPoints) * 100).toFixed(1));
}
