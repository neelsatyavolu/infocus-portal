import { requireUserId, syncUserProfile } from "@/src/lib/auth";
import {
  parseStoredCriteria,
  RUBRICS_PER_USER_MAX,
  type Rubric,
  type RubricInput
} from "@/src/lib/grading-rubrics";
import { getPlatformAccess, isExecutiveProducer } from "@/src/lib/platform-admin";
import { prisma } from "@/src/lib/prisma";

/** Rubrics are for whoever grades Final Cuts: executive producers (same check as the grade route). */
export async function requireRubricUser() {
  const userId = await requireUserId();
  const user = await syncUserProfile(userId);
  const access = await getPlatformAccess(user.email);
  if (!isExecutiveProducer(access.role)) {
    throw new Error("FORBIDDEN");
  }
  return userId;
}

type StoredRubric = { id: string; name: string; criteria: unknown };

function toRubric(row: StoredRubric): Rubric | null {
  const criteria = parseStoredCriteria(row.criteria);
  return criteria ? { id: row.id, name: row.name, criteria, preset: false } : null;
}

const SELECT = { id: true, name: true, criteria: true } as const;

export async function listRubrics(ownerUserId: string): Promise<Rubric[]> {
  const rows = await prisma.gradingRubric.findMany({
    where: { ownerUserId },
    orderBy: { createdAt: "asc" },
    select: SELECT
  });
  return rows.map(toRubric).filter((rubric): rubric is Rubric => rubric !== null);
}

export async function createRubric(ownerUserId: string, input: RubricInput): Promise<Rubric> {
  const count = await prisma.gradingRubric.count({ where: { ownerUserId } });
  if (count >= RUBRICS_PER_USER_MAX) {
    throw new Error(`You can keep up to ${RUBRICS_PER_USER_MAX} rubrics. Delete one first.`);
  }
  const row = await prisma.gradingRubric.create({
    data: { ownerUserId, name: input.name, criteria: input.criteria },
    select: SELECT
  });
  return { id: row.id, name: row.name, criteria: input.criteria, preset: false };
}

/** Updates one of the owner's rubrics; NOT_FOUND for anyone else's. */
export async function updateRubric(ownerUserId: string, id: string, input: RubricInput): Promise<Rubric> {
  const result = await prisma.gradingRubric.updateMany({
    where: { id, ownerUserId },
    data: { name: input.name, criteria: input.criteria }
  });
  if (result.count === 0) {
    throw new Error("NOT_FOUND");
  }
  return { id, name: input.name, criteria: input.criteria, preset: false };
}

export async function deleteRubric(ownerUserId: string, id: string): Promise<void> {
  const result = await prisma.gradingRubric.deleteMany({ where: { id, ownerUserId } });
  if (result.count === 0) {
    throw new Error("NOT_FOUND");
  }
}
