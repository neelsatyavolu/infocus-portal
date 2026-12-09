import { pacificDateKey } from "@/src/lib/deadlines";
import { BELL_FEED_SOURCE, planNoClassSync } from "@/src/lib/no-class-days";
import { orderSchoolYears, type CalendarSyncStatus, type SchoolYear } from "@/src/lib/program-config";
import { prisma } from "@/src/lib/prisma";
import {
  SCHOOL_YEAR_SOURCE,
  planSchoolYearSync,
  schoolYearDays,
  schoolYearFromFeed,
  schoolYearsThrough
} from "@/src/lib/school-year-days";
import { addDaysToDateKey } from "@/src/lib/show-assignment";
import { applyFinalsWeeks } from "@/src/server/finals-calendar-sync";
import { classBreaksFrom, RESUME_SEARCH_DAYS } from "@/src/lib/class-breaks";
import { isSeededHoliday } from "@/src/lib/school-schedule";
import {
  fetchPalyBellFeed,
  parsePalyClassSessions,
  parsePalyNoPeriodOneDates,
  parsePalyPeriodFinalDates,
  parsePalySchoolDays
} from "@/src/server/paly-bell-schedule";
import { getProgramConfig, updateProgramConfig } from "@/src/server/program-settings";
import { applySchoolHolidays, fetchPalySchoolCalendar } from "@/src/server/school-holidays-sync";

/** How far ahead the generated calendar reaches. */
const LOOKAHEAD_DAYS = 400;

/**
 * Writes the days the school years imply (summer, and no shows before the first show) to the
 * school calendar. Only upcoming generated rows change.
 */
export async function applySchoolYears(years: readonly SchoolYear[], now = new Date()) {
  const today = pacificDateKey(now);
  const days = schoolYearDays(schoolYearsThrough(years, addDaysToDateKey(today, LOOKAHEAD_DAYS)));
  const existing = await prisma.schoolCalendarDay.findMany({ select: { date: true, source: true } });
  const plan = planSchoolYearSync({ days, existing, today });

  if (plan.upsert.length > 0) {
    await prisma.schoolCalendarDay.createMany({
      data: plan.upsert.map((day) => ({ ...day, source: SCHOOL_YEAR_SOURCE })),
      skipDuplicates: true
    });
    // One update per kind of day (there are two: a class day before the first show, and summer).
    const groups = new Map<string, { kind: string; label: string; dates: string[] }>();
    for (const day of plan.upsert) {
      const key = `${day.kind}|${day.label}`;
      const group = groups.get(key) ?? { kind: day.kind, label: day.label, dates: [] };
      groups.set(key, { ...group, dates: [...group.dates, day.date] });
    }
    for (const group of groups.values()) {
      await prisma.schoolCalendarDay.updateMany({
        where: { date: { in: group.dates }, source: SCHOOL_YEAR_SOURCE },
        data: { kind: group.kind, label: group.label }
      });
    }
  }
  if (plan.remove.length > 0) {
    await prisma.schoolCalendarDay.deleteMany({ where: { date: { in: plan.remove }, source: SCHOOL_YEAR_SOURCE } });
  }

  return { written: plan.upsert.length, removed: plan.remove.length };
}

/**
 * Marks the Mondays, Tuesdays and Thursdays Paly's bell schedule runs without InFocus's period as
 * no-class days, so they are worth no participation and get no PA. Runs after finals, so a finals
 * week keeps its own rows. Hand-set days are never touched.
 */
export async function applyNoClassDays(ics: string, period: number, now = new Date()) {
  const existing = await prisma.schoolCalendarDay.findMany({ select: { date: true, source: true } });
  const plan = planNoClassSync({
    noPeriodOneDates: parsePalyNoPeriodOneDates(ics, period),
    existing,
    today: pacificDateKey(now)
  });

  if (plan.upsert.length > 0) {
    await prisma.schoolCalendarDay.createMany({
      data: plan.upsert.map((day) => ({ ...day, source: BELL_FEED_SOURCE })),
      skipDuplicates: true
    });
    for (const kind of new Set(plan.upsert.map((day) => day.kind))) {
      const days = plan.upsert.filter((day) => day.kind === kind);
      await prisma.schoolCalendarDay.updateMany({
        where: { date: { in: days.map((day) => day.date) }, source: BELL_FEED_SOURCE },
        data: { kind, label: days[0].label }
      });
    }
  }
  if (plan.remove.length > 0) {
    await prisma.schoolCalendarDay.deleteMany({ where: { date: { in: plan.remove }, source: BELL_FEED_SOURCE } });
  }

  return { written: plan.upsert.length, removed: plan.remove.length };
}

/**
 * Saves each final of InFocus's period with the first class after it (holidays and days off
 * skipped), so producer meetings stop after the final and resume the night before class.
 * Runs after the calendar days are written. Finals already past by more than the search window are dropped.
 */
export async function applyClassBreaks(ics: string, period: number, now = new Date()) {
  const today = pacificDateKey(now);
  const finals = parsePalyPeriodFinalDates(ics, period).filter(
    (date) => addDaysToDateKey(date, RESUME_SEARCH_DAYS) >= today
  );
  const from = finals[0] ?? today;
  const until = addDaysToDateKey(finals.at(-1) ?? today, RESUME_SEARCH_DAYS + 1);
  const holidays = await prisma.schoolCalendarDay.findMany({
    where: { kind: "HOLIDAY", date: { gte: from, lt: until } },
    select: { date: true }
  });
  const daysOff = new Set(holidays.map((row) => row.date));
  const classBreaks = classBreaksFrom({
    finals,
    classDates: parsePalyClassSessions(ics, from, until, period).map((session) => session.date),
    isDayOff: (date) => daysOff.has(date) || isSeededHoliday(date)
  });
  await updateProgramConfig({ classBreaks });
  return classBreaks;
}

/**
 * The daily calendar sync, also run by Sync now in Admin → Configuration:
 * 1. reads Paly's bell schedule,
 * 2. saves a new school year the first time the schedule lists one,
 * 3. writes summer and pre-first-show days from the school years,
 * 4. marks holidays, breaks and staff days from Paly's school calendar (a separate feed),
 * 5. marks finals weeks,
 * 6. marks class days without InFocus's period as no class,
 * 7. saves the breaks after that period's finals (producer meetings skip them).
 * Holidays come first so the later steps see them. When the bell schedule cannot be read, steps 2,
 * 5, 6 and 7 are skipped; when the school calendar cannot be read, step 4 is. The status says why.
 */
export async function syncSchoolCalendar(now = new Date()): Promise<CalendarSyncStatus> {
  let ics: string | null = null;
  let message = "";
  try {
    ics = await fetchPalyBellFeed();
  } catch (error) {
    console.error("School calendar sync could not read the bell schedule", error);
    message = "Paly's calendar could not be read. Finals weeks were left as they are.";
  }

  const config = await getProgramConfig();
  let years = config.schoolYears;
  let finalsDates: string[] = [];
  if (ics) {
    try {
      const added = schoolYearFromFeed(parsePalySchoolDays(ics), years);
      if (added) {
        years = orderSchoolYears([...years, added]);
        await updateProgramConfig({ schoolYears: years });
      }
    } catch (error) {
      console.error("School calendar sync could not read school days from the bell schedule", error);
      message = "Paly's calendar was read, but its school days could not be understood.";
    }
  }

  await applySchoolYears(years, now);

  try {
    await applySchoolHolidays(await fetchPalySchoolCalendar(), now);
  } catch (error) {
    console.error("School calendar sync could not apply holidays from the school calendar", error);
    message ||= "Paly's school calendar could not be read or understood. Holidays were left as they are.";
  }

  if (ics) {
    try {
      finalsDates = (await applyFinalsWeeks(ics, now)).finalsDates;
    } catch (error) {
      console.error("School calendar sync could not apply finals weeks", error);
      message = "Paly's calendar was read, but its finals days could not be understood.";
    }
    try {
      await applyNoClassDays(ics, config.classPeriod, now);
    } catch (error) {
      console.error("School calendar sync could not apply no-class days", error);
      message ||= "Paly's calendar was read, but its days without InFocus's period could not be understood.";
    }
    try {
      await applyClassBreaks(ics, config.classPeriod, now);
    } catch (error) {
      console.error("School calendar sync could not apply class breaks", error);
      message ||= "Paly's calendar was read, but the InFocus period's finals could not be understood.";
    }
  }

  const status: CalendarSyncStatus = { at: now.toISOString(), ok: message === "", finalsDates, message };
  await updateProgramConfig({ calendarSync: status });
  return status;
}
