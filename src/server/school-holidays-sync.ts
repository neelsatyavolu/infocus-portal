import { pacificDateKey } from "@/src/lib/deadlines";
import { prisma } from "@/src/lib/prisma";
import { SCHOOL_FEED_SOURCE, parsePalySchoolHolidays, planSchoolHolidaySync } from "@/src/lib/school-holidays";
import { BELL_FEED_SOURCE } from "@/src/lib/no-class-days";
import { SCHOOL_YEAR_SOURCE } from "@/src/lib/school-year-days";

// Public subscription of Paly's main school calendar (holidays, breaks, staff days). Not the bell schedule.
const PALY_SCHOOL_CALENDAR_FEED =
  "https://www.paly.net/fs/calendar-manager/events.ics?feed_id=3384833d-0e8f-4c7c-af76-8d4e84de4efd";

/** The raw feed, uncached. Throws when it cannot be read, so a sync never acts on a bad response. */
export async function fetchPalySchoolCalendar(): Promise<string> {
  const response = await fetch(PALY_SCHOOL_CALENDAR_FEED, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`School calendar feed returned ${response.status}`);
  return response.text();
}

/**
 * Writes the no-school days in `ics` (Paly's school calendar) to the school calendar as HOLIDAY
 * rows, so shows, PA, participation and producer meetings skip them. Hand-set days, finals weeks
 * and past days are never touched.
 */
export async function applySchoolHolidays(ics: string, now = new Date()) {
  const holidays = parsePalySchoolHolidays(ics);
  const existing = await prisma.schoolCalendarDay.findMany({ select: { date: true, source: true } });
  const plan = planSchoolHolidaySync({ holidays, existing, today: pacificDateKey(now) });

  if (plan.upsert.length > 0) {
    await prisma.schoolCalendarDay.createMany({
      data: plan.upsert.map((day) => ({ ...day, kind: "HOLIDAY", source: SCHOOL_FEED_SOURCE })),
      skipDuplicates: true
    });
    // One update per name (a break shares one), taking over generated summer and no-class rows.
    const datesByLabel = new Map<string, string[]>();
    for (const day of plan.upsert) {
      datesByLabel.set(day.label, [...(datesByLabel.get(day.label) ?? []), day.date]);
    }
    for (const [label, dates] of datesByLabel) {
      await prisma.schoolCalendarDay.updateMany({
        where: { date: { in: dates }, source: { in: [SCHOOL_FEED_SOURCE, SCHOOL_YEAR_SOURCE, BELL_FEED_SOURCE] } },
        data: { kind: "HOLIDAY", label, source: SCHOOL_FEED_SOURCE }
      });
    }
  }
  if (plan.remove.length > 0) {
    await prisma.schoolCalendarDay.deleteMany({ where: { date: { in: plan.remove }, source: SCHOOL_FEED_SOURCE } });
  }

  return { holidays: holidays.length, written: plan.upsert.length, removed: plan.remove.length };
}
