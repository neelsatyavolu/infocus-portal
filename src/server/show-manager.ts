import { prisma } from "@/src/lib/prisma";
import { extractCalendarShowManager } from "@/src/lib/calendar-show-content";
import {
  SHOW_MANAGER_ROLES,
  buildShowManagerDirectory,
  buildShowManagerPool,
  resolveShowManagersForDates,
  type ShowManagerAssignment
} from "@/src/lib/show-manager";
import { earliestFirstShowDate } from "@/src/lib/school-schedule";
import { isDateKey } from "@/src/lib/show-assignment";
import { getClassPolicy } from "@/src/server/class-policy";
import { loadScheduleOverrides } from "@/src/server/show-schedule";

async function loadShowManagerCandidates() {
  const [users, assignments] = await Promise.all([
    prisma.user.findMany({
      select: { name: true, nickname: true, email: true },
      orderBy: [{ name: "asc" }, { email: "asc" }]
    }),
    prisma.platformRoleAssignment.findMany({
      where: { role: { in: [...SHOW_MANAGER_ROLES] } },
      select: { email: true }
    })
  ]);
  return { users, roleEmails: assignments.map((row) => row.email) };
}

export async function listShowManagerPool() {
  const { users, roleEmails } = await loadShowManagerCandidates();
  return buildShowManagerPool(users, roleEmails);
}

/** Email of the eligible show manager shown as `name`, or "" if no one in the pool has that name. */
export async function findShowManagerEmail(name: string) {
  const { users, roleEmails } = await loadShowManagerCandidates();
  return buildShowManagerDirectory(users, roleEmails).find((person) => person.name === name)?.email ?? "";
}

export async function resolveShowManagers(dateKeys: string[]): Promise<{
  pool: string[];
  managers: Record<string, ShowManagerAssignment>;
}> {
  const unique = [...new Set(dateKeys)].filter(isDateKey);
  const pool = await listShowManagerPool();
  if (unique.length === 0) {
    return { pool, managers: {} };
  }

  const endKey = unique.reduce((latest, dateKey) => (dateKey > latest ? dateKey : latest));
  const policy = await getClassPolicy();
  const firstShow = earliestFirstShowDate(policy);
  const [entries, scheduleOverrides] = await Promise.all([
    prisma.masterCalendarEntry.findMany({
      where: { date: { gte: firstShow, lte: endKey } },
      select: { date: true, content: true }
    }),
    loadScheduleOverrides(firstShow, endKey)
  ]);

  const overridesByDate = new Map<string, string>();
  for (const entry of entries) {
    const name = extractCalendarShowManager(entry.content);
    if (name) {
      overridesByDate.set(entry.date, name);
    }
  }

  return {
    pool,
    managers: resolveShowManagersForDates({
      dateKeys: unique,
      pool,
      overridesByDate,
      scheduleOverrides,
      policy
    })
  };
}
