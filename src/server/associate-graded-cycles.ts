import { prisma } from "@/src/lib/prisma";

/** Executive-picked graded cycles per associate (stored cycle numbers). Missing = automatic. */
export async function loadAssociateGradedCycles(userIds: string[]): Promise<Map<string, number[]>> {
  if (userIds.length === 0) return new Map();
  const rows = await prisma.associateGradedCycles.findMany({
    where: { userId: { in: userIds } },
    select: { userId: true, cycleNumbers: true }
  });
  return new Map(rows.map((row) => [row.userId, row.cycleNumbers] as const));
}

/** Replaces an associate's picks; an empty list goes back to the automatic rule. */
export async function saveAssociateGradedCycles(userId: string, cycleNumbers: number[]) {
  const unique = [...new Set(cycleNumbers)].sort((a, b) => a - b);
  if (unique.length === 0) {
    await prisma.associateGradedCycles.deleteMany({ where: { userId } });
    return [];
  }
  const saved = await prisma.associateGradedCycles.upsert({
    where: { userId },
    update: { cycleNumbers: unique },
    create: { userId, cycleNumbers: unique },
    select: { cycleNumbers: true }
  });
  return saved.cycleNumbers;
}
