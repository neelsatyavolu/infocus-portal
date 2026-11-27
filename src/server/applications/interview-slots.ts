import { parseApplicationConfig } from "@/src/lib/applications/config";
import { autoAssignSlots } from "@/src/lib/applications/interviews";
import { prisma } from "@/src/lib/prisma";
import type { ApplicationsViewer } from "@/src/server/applications/access";
import { audit, getRoundOrThrow } from "@/src/server/applications/rounds";

/**
 * Puts every submitted applicant without a slot into the earliest free one, in submission order
 * (real applicants before mocks). Only once applications have closed, so nobody is left out.
 */
export async function autoAssignInterviews(viewer: ApplicationsViewer, roundId: string) {
  const round = await getRoundOrThrow(roundId);
  if (round.status !== "CLOSED" && round.dueAt.getTime() > Date.now()) {
    throw new Error("Auto-assign opens once the application deadline has passed.");
  }
  const { interviewSlots } = parseApplicationConfig(round.config);
  const pool = await prisma.application.findMany({
    where: { roundId, status: "SUBMITTED" },
    select: { id: true, interviewSlot: true, isMock: true, submittedAt: true }
  });
  const { assigned, unplaced } = autoAssignSlots(
    interviewSlots,
    pool.map((row) => ({ id: row.id, slot: row.interviewSlot, isMock: row.isMock, submittedAt: row.submittedAt?.toISOString() ?? null }))
  );
  const changes = pool.filter((row) => (assigned.get(row.id) ?? null) !== row.interviewSlot);
  await prisma.$transaction(changes.map((row) => prisma.application.update({ where: { id: row.id }, data: { interviewSlot: assigned.get(row.id) ?? null } })));
  await audit(roundId, null, viewer.userId, "round.interviews_auto_assign", { assigned: changes.length, unplaced: unplaced.length });
  return { assigned: changes.length, unplaced: unplaced.length };
}

/** Moves one applicant to a slot (or out of one). A slot holds one person. */
export async function setInterviewSlot(viewer: ApplicationsViewer, applicationId: string, slotId: string | null) {
  const application = await prisma.application.findUnique({ where: { id: applicationId }, include: { round: true } });
  if (!application) throw new Error("NOT_FOUND");
  if (slotId) {
    const { interviewSlots } = parseApplicationConfig(application.round.config);
    if (!interviewSlots.some((slot) => slot.id === slotId)) throw new Error("That interview slot doesn't exist.");
    const holder = await prisma.application.findFirst({ where: { roundId: application.roundId, interviewSlot: slotId, NOT: { id: applicationId } }, select: { id: true } });
    if (holder) throw new Error("Someone already has that slot. Move them out first.");
  }
  await prisma.application.update({ where: { id: applicationId }, data: { interviewSlot: slotId } });
  await audit(application.roundId, applicationId, viewer.userId, "application.interview_slot", { slotId });
}
