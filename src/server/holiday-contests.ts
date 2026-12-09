import { holidayContests, type HolidayContests } from "@/src/lib/holiday-contests";
import { getProgramConfig } from "@/src/server/program-settings";

/** The Thanksgiving and Christmas contests as set in Admin, for route handlers, pages and Inngest jobs. */
export async function getHolidayContests(): Promise<HolidayContests> {
  return holidayContests((await getProgramConfig()).events.contests);
}
