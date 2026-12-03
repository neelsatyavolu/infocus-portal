import { handleRouteError } from "@/src/lib/api-errors";
import { getRealSessionUser } from "@/src/lib/auth";
import { ok } from "@/src/lib/http";
import { sortNamedPeople } from "@/src/lib/name-sort";
import { prisma } from "@/src/lib/prisma";
import { normalizeEmail } from "@/src/lib/platform-admin";
import { TEST_STUDENT_ID } from "@/src/lib/test-student";
import { allowedViewAsTargetEmails, canControlViewAs } from "@/src/lib/view-as";

export async function GET() {
  try {
    const real = await getRealSessionUser();
    if (!real) {
      throw new Error("UNAUTHORIZED");
    }
    if (!canControlViewAs(real.email)) {
      throw new Error("FORBIDDEN");
    }

    const allowed = allowedViewAsTargetEmails(real.email);
    const users = await prisma.user.findMany({
      select: { id: true, name: true, nickname: true, email: true, imageUrl: true },
      ...(allowed
        ? {
            where: {
              OR: allowed.map((email) => ({
                email: { equals: email, mode: "insensitive" as const }
              }))
            }
          }
        : {})
    });
    const visible =
      allowed === null
        ? users
        : users.filter((user) => allowed.some((email) => normalizeEmail(email) === normalizeEmail(user.email)));

    // People lists leave out the hidden Test Student, so full View as adds it back by id.
    const testStudent =
      allowed === null
        ? await prisma.user.findUnique({ where: { id: TEST_STUDENT_ID }, select: { id: true, name: true, nickname: true, email: true, imageUrl: true } })
        : null;

    return ok(sortNamedPeople(testStudent ? [...visible, testStudent] : visible, "lastName"));
  } catch (error) {
    return handleRouteError(error);
  }
}
