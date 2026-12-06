import { normalizeToss } from "@/src/lib/package-toss";
import { prisma } from "@/src/lib/prisma";
import { QUEUE_UPCOMING_SHOW_COUNT } from "@/src/lib/publishing-queue";
import { listUpcomingShowDays } from "@/src/server/show-schedule";

/** Show tosses by date, for the given show dates. */
export async function loadShowTosses(dates: string[]): Promise<Map<string, string>> {
  if (dates.length === 0) return new Map();
  const rows = await prisma.showToss.findMany({ where: { date: { in: dates } }, select: { date: true, toss: true } });
  return new Map(rows.map((row) => [row.date, row.toss]));
}

/**
 * Saves the toss of an upcoming show, whether or not a package is queued there. A blank toss
 * clears it. Returns the saved toss ("" when cleared).
 */
export async function setShowToss(date: string, rawToss: string) {
  const upcoming = await listUpcomingShowDays(QUEUE_UPCOMING_SHOW_COUNT);
  if (!upcoming.some((show) => show.date === date)) throw new Error("That day isn't an upcoming show.");
  const toss = normalizeToss(rawToss);
  if (!toss) {
    await prisma.showToss.deleteMany({ where: { date } });
    return "";
  }
  const saved = await prisma.showToss.upsert({
    where: { date },
    create: { date, toss },
    update: { toss },
    select: { toss: true }
  });
  return saved.toss;
}
