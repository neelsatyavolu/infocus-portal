import type { PlatformRole } from "@prisma/client";
import { cycleSemesterTerm } from "@/src/lib/package-grades";
import { maxCheckInPointsPerCycle } from "@/src/lib/package-stages";
import { DEFAULT_GRADING_POLICY, type GradingPolicy } from "@/src/lib/policy/grading-policy";

/**
 * Associate producers: 2 packages in S1, 3 in S2 by default (`policy.packages.associateRequired`,
 * set in Admin → Class rules). Regular reporters make one package per cycle in the semester.
 */
export const ASSOCIATE_REQUIRED_CYCLES = {
  1: DEFAULT_GRADING_POLICY.packages.associateRequired.s1,
  2: DEFAULT_GRADING_POLICY.packages.associateRequired.s2
} as const;

export function isAssociateProducerRole(role: PlatformRole | null | undefined) {
  return role === "ASSOCIATE_PRODUCER";
}

/**
 * Packages a student must make in semester `term`, where `availableCount` is how many cycles that
 * semester has (the cycles cyclesPerSemester turns on). Reporters make one per cycle; associates
 * make the policy's count for the semester, capped at the cycles that exist.
 */
export function requiredCyclesForRole(
  role: PlatformRole | null | undefined,
  term: 1 | 2,
  availableCount: number,
  policy: GradingPolicy = DEFAULT_GRADING_POLICY
) {
  const available = Math.max(0, availableCount);
  if (!isAssociateProducerRole(role)) return available;
  const associate = policy.packages.associateRequired;
  return Math.min(term === 1 ? associate.s1 : associate.s2, available);
}

export function semesterCheckInMax(
  role: PlatformRole | null | undefined,
  term: 1 | 2,
  availableCount: number,
  policy: GradingPolicy = DEFAULT_GRADING_POLICY
) {
  return requiredCyclesForRole(role, term, availableCount, policy) * maxCheckInPointsPerCycle(policy);
}

export type CycleQuotaInput = {
  cycleNumber: number;
  isMember: boolean;
  finalCutPoints: number | null;
  finalCutExcluded?: boolean;
  checkInPoints: number | null;
  checkInPossible: number | null;
  finalDeadlinePassed: boolean;
};

export type CycleQuotaResult = {
  countedCycles: boolean[];
  /** Per-cycle scores for tiles / All Grades. AP skips stay null until a missed quota pads a 0. */
  displayFinalCutPoints: Array<number | null>;
  displayCheckInPoints: Array<number | null>;
  displayCheckInPossible: Array<number | null>;
  /** Best required-N (plus missed-quota zeros) used for the weighted percentage. */
  countedFinalCutPoints: Array<number | null>;
  countedCheckInPoints: Array<number | null>;
  countedCheckInPossible: Array<number | null>;
};

function cycleRank(cycle: CycleQuotaInput, finalCutMax: number) {
  const earned = (cycle.finalCutPoints ?? 0) + (cycle.checkInPoints ?? 0);
  const possible =
    (cycle.finalCutPoints !== null ? finalCutMax : 0) +
    (cycle.checkInPoints !== null ? (cycle.checkInPossible ?? 0) : 0);
  if (possible <= 0) return -1;
  return earned / possible;
}

/**
 * Associates may skip cycles. Skipped work is excluded (not a 0) unless they
 * still cannot meet the semester quota after remaining finals have passed.
 * Extra packages they join can replace a weaker counted cycle.
 *
 * `pickedCycleNumbers` (an executive's choice in the Grade Editor) overrides that for each
 * semester that has picks: exactly the picked cycles count, and a picked cycle with no work
 * is a 0 once its final deadline passes.
 */
export function applyCycleRequirementQuota(
  cycles: CycleQuotaInput[],
  role: PlatformRole | null | undefined,
  pickedCycleNumbers?: readonly number[] | null,
  policy: GradingPolicy = DEFAULT_GRADING_POLICY
): CycleQuotaResult {
  const checkInMax = maxCheckInPointsPerCycle(policy);
  const countedCycles = cycles.map(() => true);
  const displayFinalCutPoints = cycles.map((cycle) => cycle.finalCutPoints);
  const displayCheckInPoints = cycles.map((cycle) => cycle.checkInPoints);
  const displayCheckInPossible = cycles.map((cycle) => cycle.checkInPossible);
  const countedFinalCutPoints = [...displayFinalCutPoints];
  const countedCheckInPoints = [...displayCheckInPoints];
  const countedCheckInPossible = [...displayCheckInPossible];

  if (!isAssociateProducerRole(role)) {
    return {
      countedCycles,
      displayFinalCutPoints,
      displayCheckInPoints,
      displayCheckInPossible,
      countedFinalCutPoints,
      countedCheckInPoints,
      countedCheckInPossible
    };
  }

  for (const term of [1, 2] as const) {
    const indices = cycles
      .map((cycle, index) => (cycleSemesterTerm(cycle.cycleNumber) === term ? index : -1))
      .filter((index) => index >= 0);
    if (indices.length === 0) continue;

    const picked = new Set(pickedCycleNumbers ?? []);
    if (indices.some((index) => picked.has(cycles[index]!.cycleNumber))) {
      for (const index of indices) {
        const cycle = cycles[index]!;
        if (!picked.has(cycle.cycleNumber)) {
          countedCycles[index] = false;
          if (!cycle.isMember) {
            displayFinalCutPoints[index] = null;
            displayCheckInPoints[index] = null;
            displayCheckInPossible[index] = null;
          }
          countedFinalCutPoints[index] = null;
          countedCheckInPoints[index] = null;
          countedCheckInPossible[index] = null;
        } else if (!cycle.isMember) {
          const zero = cycle.finalDeadlinePassed;
          const finalCut = zero && !cycle.finalCutExcluded ? 0 : null;
          displayFinalCutPoints[index] = finalCut;
          displayCheckInPoints[index] = zero ? 0 : null;
          displayCheckInPossible[index] = zero ? checkInMax : null;
          countedFinalCutPoints[index] = finalCut;
          countedCheckInPoints[index] = zero ? 0 : null;
          countedCheckInPossible[index] = zero ? checkInMax : null;
        }
      }
      continue;
    }

    const required = requiredCyclesForRole(role, term, indices.length, policy);
    const memberIdx = indices.filter((index) => cycles[index]!.isMember);
    const skippedIdx = indices.filter((index) => !cycles[index]!.isMember);

    for (const index of skippedIdx) {
      countedCycles[index] = false;
      displayFinalCutPoints[index] = null;
      displayCheckInPoints[index] = null;
      displayCheckInPossible[index] = null;
      countedFinalCutPoints[index] = null;
      countedCheckInPoints[index] = null;
      countedCheckInPossible[index] = null;
    }

    const ranked = [...memberIdx].sort(
      (left, right) =>
        cycleRank(cycles[right]!, policy.packages.finalCutPoints) - cycleRank(cycles[left]!, policy.packages.finalCutPoints)
    );
    const kept = new Set(ranked.slice(0, required));
    for (const index of memberIdx) {
      if (kept.has(index)) continue;
      countedCycles[index] = false;
      countedFinalCutPoints[index] = null;
      countedCheckInPoints[index] = null;
      countedCheckInPossible[index] = null;
    }

    let selected = kept.size;
    const futureSlots = skippedIdx.filter((index) => !cycles[index]!.finalDeadlinePassed).length;
    if (selected + futureSlots >= required) continue;

    for (const index of skippedIdx) {
      if (selected >= required) break;
      if (!cycles[index]!.finalDeadlinePassed) continue;
      countedCycles[index] = true;
      displayFinalCutPoints[index] = cycles[index]!.finalCutExcluded ? null : 0;
      displayCheckInPoints[index] = 0;
      displayCheckInPossible[index] = checkInMax;
      countedFinalCutPoints[index] = cycles[index]!.finalCutExcluded ? null : 0;
      countedCheckInPoints[index] = 0;
      countedCheckInPossible[index] = checkInMax;
      selected += 1;
    }
  }

  return {
    countedCycles,
    displayFinalCutPoints,
    displayCheckInPoints,
    displayCheckInPossible,
    countedFinalCutPoints,
    countedCheckInPoints,
    countedCheckInPossible
  };
}
