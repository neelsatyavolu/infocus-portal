import type { PlatformRole } from "@prisma/client";
import { mayRejectPackage } from "@/src/lib/package-rejection";
import { prisma } from "@/src/lib/prisma";
import { assertGradesUnlocked } from "@/src/server/semester-grades";

/** The Final Cut grade a rejected package's members get: 0, counted like any graded score. */
const ZERO_FINAL_CUT = {
  awardedFinalCutPoints: 0,
  finalCutPoints: 0,
  effortPoints: 0,
  teamworkPoints: 0,
  finalCutState: null
} as const;

/**
 * Reject a package (or undo that). Rejecting takes it off every pending list and the publishing
 * queue, stops members from uploading, and writes a 0 Final Cut grade for each member.
 * Un-rejecting clears the mark only: the 0s stay until producers grade the Final Cut again.
 */
export async function setPackageRejected(input: {
  rowId: string;
  rejected: boolean;
  actorUserId: string;
  role: PlatformRole | null;
}) {
  if (!mayRejectPackage(input.role)) throw new Error("FORBIDDEN");

  const row = await prisma.packageProgressRow.findUnique({
    where: { id: input.rowId },
    select: { cycleNumber: true, rejectedAt: true, members: { select: { userId: true } } }
  });
  if (!row) throw new Error("NOT_FOUND");

  if (!input.rejected) {
    return prisma.packageProgressRow.update({
      where: { id: input.rowId },
      data: { rejectedAt: null, rejectedByUserId: null }
    });
  }

  await assertGradesUnlocked();
  const [updated] = await prisma.$transaction([
    prisma.packageProgressRow.update({
      where: { id: input.rowId },
      data: {
        rejectedAt: row.rejectedAt ?? new Date(),
        rejectedByUserId: input.actorUserId,
        queuedForAirAt: null,
        queuedForShowDate: null,
        queuedMediaVersionId: null,
        finalCutResubmitAllowed: false,
        turnInReopenedUntil: null
      }
    }),
    ...row.members.map((member) =>
      prisma.packageGrade.upsert({
        where: { cycleNumber_userId: { cycleNumber: row.cycleNumber, userId: member.userId } },
        create: { cycleNumber: row.cycleNumber, userId: member.userId, ...ZERO_FINAL_CUT },
        update: ZERO_FINAL_CUT
      })
    )
  ]);
  return updated;
}
