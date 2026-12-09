"use client";

import { useClassPolicy } from "@/components/class-policy-provider";
import { holidayContests, type HolidayContests } from "@/src/lib/holiday-contests";

/** The Thanksgiving and Christmas contests as set in Admin (defaults outside the app layout). */
export function useHolidayContests(): HolidayContests {
  return holidayContests(useClassPolicy().events.contests);
}
