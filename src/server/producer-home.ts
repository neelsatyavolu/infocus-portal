import type { PlatformRole } from "@prisma/client";
import type { ClassOverview, ReviewQueueRow } from "@/components/home/executive-groups";
import { prisma } from "@/src/lib/prisma";
import { getClassPolicy } from "@/src/server/class-policy";
import { buildAllCyclesPart, GROUP_SELECT, loadReadyAt } from "@/src/server/executive-dashboard";
import { activeCycleNumberFor, ensurePackageProgressDefaults } from "@/src/server/package-progress-data";

export type ProducerHomeGroups = {
  cycleNumber: number;
  /** Stage counts for the groups the viewer produces this cycle. */
  overview: ClassOverview;
  /** Their cuts waiting on a review, this cycle and earlier ones still open. */
  reviewQueue: ReviewQueueRow[];
};

/**
 * Home for an associate producer: the groups they are the assigned producer on, run through the
 * same pipeline as the executive Home (buildAllCyclesPart), so stages and "needs you" match Groups.
 * Null when the roster can't load.
 */
export async function loadProducerHomeGroups(
  viewer: { userId: string; role: PlatformRole | null },
  now: Date = new Date()
): Promise<ProducerHomeGroups | null> {
  try {
    const cycles = await ensurePackageProgressDefaults();
    const cycleNumber = activeCycleNumberFor(cycles, now);
    const [records, policy] = await Promise.all([
      prisma.packageProgressRow.findMany({
        // Cycle 0 holds custom Publishing Queue packages, not roster groups.
        where: { cycleNumber: { gte: 1, lte: cycleNumber }, assignedProducerUserId: viewer.userId },
        orderBy: [{ cycleNumber: "asc" }, { rowOrder: "asc" }],
        select: GROUP_SELECT
      }),
      getClassPolicy()
    ]);
    const readyAt = await loadReadyAt(records.map((record) => record.id));
    const part = buildAllCyclesPart(records, [], readyAt, viewer, cycles, cycleNumber, now, null, policy.grading);
    return { cycleNumber, overview: part.overview, reviewQueue: part.reviewQueue };
  } catch (error) {
    console.error("Failed to load the producer's groups for Home:", error);
    return null;
  }
}
