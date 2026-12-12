import { z } from "zod";
import { handleRouteError } from "@/src/lib/api-errors";
import { requireUserId, syncUserProfile } from "@/src/lib/auth";
import { ok } from "@/src/lib/http";
import { cycleNumberInSemester } from "@/src/lib/package-grades";
import { getPlatformAccess, hasPlatformRole } from "@/src/lib/platform-admin";
import { semesterGradesCsv, semesterGradesLocked, semesterGradesVisible } from "@/src/lib/semester-grades";
import { getCycleTerm } from "@/src/server/program-settings";
import { getSemesterGrades, setSemesterGradesFinalized } from "@/src/server/semester-grades";

/** Saving every student's grade runs a gradebook per student. */
export const maxDuration = 60;

const bodySchema = z.object({ finalized: z.boolean() });

async function requireGradeEditor() {
  const userId = await requireUserId();
  const user = await syncUserProfile(userId);
  const access = await getPlatformAccess(user.email);
  if (!hasPlatformRole(access.role, "EXECUTIVE_PRODUCER")) {
    throw new Error("FORBIDDEN");
  }
}

async function state() {
  const [term, saved] = await Promise.all([getCycleTerm(), getSemesterGrades()]);
  return {
    term,
    locked: semesterGradesLocked(saved),
    saved: semesterGradesVisible(saved) ? saved : null
  };
}

/** GET: the current semester, whether its grades are finalized, and any saved grades still kept. ?format=csv downloads them. */
export async function GET(request: Request) {
  try {
    await requireGradeEditor();
    const current = await state();
    if (new URL(request.url).searchParams.get("format") === "csv") {
      if (!current.saved) throw new Error("NOT_FOUND");
      const csv = semesterGradesCsv(current.saved, (cycleNumber) => `Cycle ${cycleNumberInSemester(cycleNumber)}`);
      return new Response(csv, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="S${current.saved.term}-final-grades.csv"`,
          "Cache-Control": "no-store"
        }
      });
    }
    return ok(current);
  } catch (error) {
    return handleRouteError(error);
  }
}

/** POST { finalized }: executives finalize (save and lock) or unlock the current semester's grades. */
export async function POST(request: Request) {
  try {
    await requireGradeEditor();
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new Error("BAD_REQUEST");
    await setSemesterGradesFinalized(parsed.data.finalized);
    return ok(await state());
  } catch (error) {
    return handleRouteError(error);
  }
}
