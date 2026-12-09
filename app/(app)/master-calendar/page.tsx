import type { Metadata } from "next";
import { pacificDateKey } from "@/components/master-calendar/calendar-model";
import { getCurrentAppUser } from "@/src/lib/current-app-user";
import { masterCalendarStartMonth, parseMasterCalendarMonthParam } from "@/src/lib/master-calendar-month";
import { getClassPolicy } from "@/src/server/class-policy";
import { currentCalendarMonthKey, loadMasterCalendarMonth } from "@/src/server/master-calendar-data";
import MasterCalendarClient from "./master-calendar-client";

export const metadata: Metadata = { title: "Master Calendar" };

export default async function MasterCalendarPage({
  searchParams
}: {
  searchParams: Promise<{ month?: string | string[] }>;
}) {
  const [{ platformRole }, { month: monthParam }, policy] = await Promise.all([
    getCurrentAppUser(),
    searchParams,
    getClassPolicy()
  ]);
  const startMonth = masterCalendarStartMonth(policy);
  const month = parseMasterCalendarMonthParam(monthParam, currentCalendarMonthKey(new Date(), startMonth), startMonth);
  const initialData = await loadMasterCalendarMonth(month, platformRole);
  return <MasterCalendarClient initialData={initialData} todayKey={pacificDateKey()} />;
}
