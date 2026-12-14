import { pacificDateKey } from "@/src/lib/deadlines";
import { labeledUser } from "@/src/lib/user-display";
import { cycleSemesterTerm } from "@/src/lib/package-grades";
import { prisma } from "@/src/lib/prisma";
import { getProgramConfig, getWorkTurnInClosedAfter } from "@/src/server/program-settings";

/** Longest one reopen can run. */
export const MAX_TURN_IN_REOPEN_MS = 30 * 24 * 60 * 60 * 1000;

export type TurnInReopenPackage = {
  id: string;
  cycleNumber: number;
  groupTopic: string;
  members: string[];
  /** ISO end of an active reopen, else null. */
  reopenedUntil: string | null;
  rejected: boolean;
};

/**
 * Admin → Overview: while the semester's turn-in is closed, the packages of that semester and
 * which of them are reopened. `closedAfter` is null while turn-in is open (the card hides).
 */
export async function loadTurnInReopen(now = new Date()): Promise<{
  closedAfter: string | null;
  packages: TurnInReopenPackage[];
}> {
  const closedAfter = await getWorkTurnInClosedAfter(now);
  if (!closedAfter) return { closedAfter: null, packages: [] };

  const { schoolYears } = await getProgramConfig();
  const today = pacificDateKey(now);
  const year = schoolYears.find((entry) => entry.firstDay <= today && today <= entry.lastDay);
  const term = year?.firstSemesterLastWorkDay === closedAfter ? 1 : 2;

  const rows = await prisma.packageProgressRow.findMany({
    where: { groupTopic: { not: "" } },
    orderBy: [{ cycleNumber: "asc" }, { groupTopic: "asc" }],
    select: {
      id: true,
      cycleNumber: true,
      groupTopic: true,
      turnInReopenedUntil: true,
      rejectedAt: true,
      members: { select: { user: { select: { name: true, nickname: true, email: true } } } }
    }
  });
  return {
    closedAfter,
    packages: rows
      .filter((row) => cycleSemesterTerm(row.cycleNumber) === term)
      .map((row) => ({
        id: row.id,
        cycleNumber: row.cycleNumber,
        groupTopic: row.groupTopic,
        members: row.members.map((member) => labeledUser(member.user).name ?? "Member"),
        reopenedUntil:
          row.turnInReopenedUntil && row.turnInReopenedUntil > now ? row.turnInReopenedUntil.toISOString() : null,
        rejected: Boolean(row.rejectedAt)
      }))
  };
}

/** Reopen turn-in for one package until `until`, or end a reopen (`until` null). */
export async function setTurnInReopen(rowId: string, until: Date | null, now = new Date()) {
  const row = await prisma.packageProgressRow.findUnique({ where: { id: rowId }, select: { rejectedAt: true } });
  if (!row) throw new Error("NOT_FOUND");
  if (until) {
    if (row.rejectedAt) throw new Error("This package was rejected. Un-reject it before reopening turn-in.");
    const length = until.getTime() - now.getTime();
    if (length <= 0) throw new Error("Pick an end time in the future.");
    if (length > MAX_TURN_IN_REOPEN_MS) throw new Error("A reopen can last at most 30 days.");
  }
  return prisma.packageProgressRow.update({
    where: { id: rowId },
    data: { turnInReopenedUntil: until }
  });
}
