import { pacificDateKey } from "@/src/lib/meetings/schedule";
import { prisma } from "@/src/lib/prisma";
import { resolveScheduleDay } from "@/src/lib/school-schedule";
import { addDaysToDateKey } from "@/src/lib/show-assignment";
import { loadScheduleOverrides } from "@/src/server/show-schedule";
import { buildBulletinSectionContent } from "@/src/server/teleprompter-bulletin";

export type BulletinRefreshResult =
  | { status: "no_show"; date: string }
  | { status: "no_doc"; date: string }
  | { status: "unavailable"; date: string }
  | { status: "refreshed"; date: string; sections: number };

/**
 * 7 PM Pacific the night before a show is filmed: refetches A2 (the bulletin) in that show's
 * teleprompter docs, the same as Refetch bulletin, so the next day's announcements are in. When
 * announcements can't be loaded it leaves A2 alone instead of emptying it.
 */
export async function refreshTomorrowBulletins(now = new Date()): Promise<BulletinRefreshResult> {
  const date = addDaysToDateKey(pacificDateKey(now), 1);
  if (resolveScheduleDay(date, await loadScheduleOverrides(date, date)).kind !== "SHOW") {
    return { status: "no_show", date };
  }
  // Teleprompter docs store their show date at noon UTC (getNextShowDate).
  const showDate = new Date(`${date}T12:00:00.000Z`);
  const sections = await prisma.teleprompterSection.findMany({
    where: { label: "A2", doc: { showDate } },
    select: { id: true }
  });
  if (sections.length === 0) return { status: "no_doc", date };

  const { content, autofill } = await buildBulletinSectionContent(showDate);
  if (autofill.status === "unavailable") return { status: "unavailable", date };
  await prisma.teleprompterSection.updateMany({
    where: { id: { in: sections.map((section) => section.id) } },
    data: { content }
  });
  return { status: "refreshed", date, sections: sections.length };
}
