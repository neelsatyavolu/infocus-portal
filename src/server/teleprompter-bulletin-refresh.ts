import { pacificDateKey } from "@/src/lib/meetings/schedule";
import { mergeBulletinContent } from "@/src/lib/teleprompter-bulletin-merge";
import { prisma } from "@/src/lib/prisma";
import { resolveScheduleDay } from "@/src/lib/school-schedule";
import { addDaysToDateKey } from "@/src/lib/show-assignment";
import { loadScheduleOverrides } from "@/src/server/show-schedule";
import { fetchSubmittedAnnouncements } from "@/src/server/announcement-submissions";
import { loadA2Bulletin } from "@/src/server/teleprompter-bulletin";

/** Every submitted announcement's text, or none when they can't be read (then unmatched blocks are kept). */
async function loadKnownAnnouncements() {
  try {
    const { announcements } = await fetchSubmittedAnnouncements({ includeSchoologyOnly: false });
    return announcements.map((entry) => entry.announcement);
  } catch (error) {
    console.error("Bulletin refresh: submitted announcements unavailable", error);
    return [];
  }
}

export type BulletinRefreshResult =
  | { status: "no_show"; date: string }
  | { status: "no_doc"; date: string }
  | { status: "unavailable"; date: string }
  | { status: "refreshed"; date: string; sections: number };

/**
 * 7 PM Pacific the night before a show is filmed: refetches A2 (the bulletin) in that show's
 * teleprompter docs so the next day's announcements are in. It merges rather than replaces, keeping
 * hand edits (src/lib/teleprompter-bulletin-merge.ts). When announcements can't be loaded it
 * leaves A2 alone instead of emptying it.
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
    select: { id: true, content: true }
  });
  if (sections.length === 0) return { status: "no_doc", date };

  const bulletin = await loadA2Bulletin(showDate);
  if (bulletin.autofill.status === "unavailable") return { status: "unavailable", date };
  const fresh = bulletin.announcements.map((entry) => entry.announcement);
  const known = await loadKnownAnnouncements();

  for (const section of sections) {
    const content = mergeBulletinContent({ current: section.content, fresh, known });
    if (content === section.content) continue;
    // A producer editing A2 right now wins.
    await prisma.teleprompterSection.updateMany({ where: { id: section.id, content: section.content }, data: { content } });
  }
  return { status: "refreshed", date, sections: sections.length };
}
