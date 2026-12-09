import { earliestFirstShowDate, type SchedulePolicy } from "@/src/lib/school-schedule";

const MONTH_PARAM_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

/**
 * First month (YYYY-MM) the Master Calendar shows: the month of the earliest configured school
 * year's first show. `policy` is the ClassPolicy; omitted, 2026–27 ("2026-09").
 */
export function masterCalendarStartMonth(policy?: SchedulePolicy) {
  return earliestFirstShowDate(policy).slice(0, 7);
}

/** The 2026–27 start month. Pages pass masterCalendarStartMonth(policy) instead. */
export const MASTER_CALENDAR_START_MONTH = masterCalendarStartMonth();

/**
 * Reads `?month=YYYY-MM` for the Master Calendar. Anything malformed falls back to `fallback`
 * (the current month); months before the calendar starts clamp to the first month.
 */
export function parseMasterCalendarMonthParam(
  value: string | string[] | undefined,
  fallback: string,
  startMonth = MASTER_CALENDAR_START_MONTH
): string {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || !MONTH_PARAM_PATTERN.test(raw)) {
    return fallback;
  }
  return raw < startMonth ? startMonth : raw;
}
