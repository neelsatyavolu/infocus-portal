import { cache } from "react";
import type { Prisma } from "@prisma/client";
import {
  activeCycleNumbers,
  cycleCountsFromLegacy,
  cycleCountsSchema,
  plannedCycleNumbers,
  type CycleCounts
} from "@/src/lib/cycle-counts";
import { parseProgramConfig, type ProgramConfig } from "@/src/lib/program-config";
import { prisma } from "@/src/lib/prisma";
import { workTurnInClosedAfter, workTurnInClosedMessage } from "@/src/lib/work-turn-in";

export const DEFAULT_CYCLES_PER_SEMESTER = 3;
export const MIN_CYCLES_PER_SEMESTER = 1;
export const MAX_CYCLES_PER_SEMESTER = 8;

const SETTING_ID = "singleton";

/** Deduped per server render via React cache(); route handlers run it each call. */
export const getProgramSettings = cache(async function getProgramSettings() {
  const existing = await prisma.programSetting.findUnique({
    where: { id: SETTING_ID }
  });

  if (existing) {
    return existing;
  }

  return prisma.programSetting.upsert({
    where: { id: SETTING_ID },
    update: {},
    create: { id: SETTING_ID, cyclesPerSemester: DEFAULT_CYCLES_PER_SEMESTER }
  });
});

/** Each semester's cycle count: the saved counts, or the old single number until they are saved. */
export function cycleCountsOf(settings: { cyclesPerSemester: number; config: unknown }): CycleCounts {
  return parseProgramConfig(settings.config).cycleCounts ?? cycleCountsFromLegacy(settings.cyclesPerSemester);
}

/**
 * The cycles turned on now (src/lib/cycle-counts.ts activeCycleNumbers): semester 1's until it is
 * reset, then semester 2's. For a settings row read directly (the one-query read path).
 */
export function activeCycleNumbersOf(settings: { cyclesPerSemester: number; config: unknown }) {
  const config = parseProgramConfig(settings.config);
  const counts = config.cycleCounts ?? cycleCountsFromLegacy(settings.cyclesPerSemester);
  return activeCycleNumbers(counts, Boolean(config.semesterOneResetAt));
}

/** The semester whose cycles are on: 2 once semester 1 has been reset, else 1. */
export function cycleTermOf(config: Pick<ProgramConfig, "semesterOneResetAt">): 1 | 2 {
  return config.semesterOneResetAt ? 2 : 1;
}

export async function getCycleTerm() {
  return cycleTermOf(parseProgramConfig((await getProgramSettings()).config));
}

export async function getCycleCounts() {
  return cycleCountsOf(await getProgramSettings());
}

export async function setCycleCounts(value: CycleCounts) {
  const parsed = cycleCountsSchema.safeParse(value);
  if (!parsed.success) throw new Error("BAD_REQUEST");
  const config = await updateProgramConfig({ cycleCounts: parsed.data });
  return config.cycleCounts ?? parsed.data;
}

/** The cycles turned on today, in order. */
export async function getCycleNumbers() {
  return activeCycleNumbersOf(await getProgramSettings());
}

/**
 * Cycle Dates' cycles: every cycle the year plans, including semester 2's before it begins, so
 * their dates can be set early.
 */
export function cycleDatesNumbers(counts: CycleCounts) {
  return plannedCycleNumbers(counts);
}

/** Cycle Dates can save any planned cycle, including semester 2's before it begins. */
export async function assertCycleDatesNumber(value: number) {
  if (!cycleDatesNumbers(await getCycleCounts()).includes(value)) {
    throw new Error("BAD_REQUEST");
  }
  return value;
}

export async function assertValidCycleNumber(value: number) {
  if (!Number.isInteger(value) || !(await getCycleNumbers()).includes(value)) {
    throw new Error("BAD_REQUEST");
  }

  return value;
}

/** The cycle the Class Board shows, or null to follow the current cycle. */
export async function getClassBoardCycleNumber() {
  const { classBoardCycleNumber } = await getProgramSettings();
  if (classBoardCycleNumber === null) return null;
  // A pinned cycle that was later removed falls back to the current cycle.
  const exists = await prisma.packageCycle.count({ where: { cycleNumber: classBoardCycleNumber } });
  return exists ? classBoardCycleNumber : null;
}

export async function setClassBoardCycleNumber(value: number | null) {
  if (value !== null) {
    const exists = await prisma.packageCycle.count({ where: { cycleNumber: value } });
    if (!exists) throw new Error("BAD_REQUEST");
  }
  return prisma.programSetting.upsert({
    where: { id: SETTING_ID },
    update: { classBoardCycleNumber: value },
    create: { id: SETTING_ID, cyclesPerSemester: DEFAULT_CYCLES_PER_SEMESTER, classBoardCycleNumber: value }
  });
}

/** Admin → Configuration values, with defaults filled in. */
export async function getProgramConfig(): Promise<ProgramConfig> {
  const settings = await getProgramSettings();
  return parseProgramConfig(settings.config);
}

/** Merges `patch` into the stored configuration and returns the result. */
export async function updateProgramConfig(patch: Partial<ProgramConfig>): Promise<ProgramConfig> {
  // Read the row directly: getProgramSettings() is cached for the request and may be stale here.
  const row = await prisma.programSetting.findUnique({ where: { id: SETTING_ID }, select: { config: true } });
  const next = parseProgramConfig({ ...parseProgramConfig(row?.config), ...patch });
  const config = next as unknown as Prisma.InputJsonValue;
  await prisma.programSetting.upsert({
    where: { id: SETTING_ID },
    update: { config },
    create: { id: SETTING_ID, cyclesPerSemester: DEFAULT_CYCLES_PER_SEMESTER, config }
  });
  return next;
}

/** The last turn-in day when students can no longer turn in work right now, else null. */
export async function getWorkTurnInClosedAfter(now = new Date()) {
  const { schoolYears } = await getProgramConfig();
  return workTurnInClosedAfter(schoolYears, now);
}

/** Throws a friendly error when the semester's last turn-in day has passed. */
export async function assertWorkTurnInOpen(now = new Date()) {
  const closedAfter = await getWorkTurnInClosedAfter(now);
  if (closedAfter) {
    throw new Error(workTurnInClosedMessage(closedAfter));
  }
}
