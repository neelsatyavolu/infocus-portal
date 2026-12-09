import { z } from "zod";
import { handleRouteError } from "@/src/lib/api-errors";
import { requireUserId, syncUserProfile } from "@/src/lib/auth";
import { ok } from "@/src/lib/http";
import { FINAL_CUT_POINTS_LIMIT } from "@/src/lib/policy/grading-policy";

// saveFinalCutGrade clamps each part to half the class policy's final cut points.
const PART_LIMIT = FINAL_CUT_POINTS_LIMIT / 2;
import { parseDateInput } from "@/src/lib/extensions";
import { getPlatformAccess, isExecutiveProducer } from "@/src/lib/platform-admin";
import { setFinalCutLatePenalty } from "@/src/server/final-cut-late-penalty";
import { saveFinalCutGrade } from "@/src/server/package-cycle-stage";

const schema = z.object({
  rowId: z.string().min(1),
  scores: z
    .array(
      z.object({
        memberUserId: z.string().min(1),
        qualityPoints: z.number().min(0).max(PART_LIMIT),
        effortPoints: z.number().min(0).max(PART_LIMIT)
      })
    )
    .min(1)
    .max(20)
    .refine((scores) => new Set(scores.map((score) => score.memberUserId)).size === scores.length),
  turnedInDate: z.string().nullable().optional()
});

export async function POST(request: Request) {
  try {
    const userId = await requireUserId();
    const user = await syncUserProfile(userId);
    const access = await getPlatformAccess(user.email);
    if (!isExecutiveProducer(access.role)) {
      throw new Error("FORBIDDEN");
    }

    const payload = schema.parse(await request.json());
    const result = await saveFinalCutGrade({
      rowId: payload.rowId,
      graderUserId: userId,
      role: access.role,
      scores: payload.scores,
      turnedInDate: payload.turnedInDate === undefined ? undefined : parseDateInput(payload.turnedInDate)
    });
    return ok(result);
  } catch (error) {
    return handleRouteError(error);
  }
}

const penaltySchema = z.object({
  rowId: z.string().min(1),
  memberUserId: z.string().min(1),
  /** One of the offered percentages, or null for the automatic penalty. */
  percent: z.number().int().nullable()
});

export async function PATCH(request: Request) {
  try {
    const userId = await requireUserId();
    const user = await syncUserProfile(userId);
    const access = await getPlatformAccess(user.email);
    const payload = penaltySchema.parse(await request.json());
    return ok(await setFinalCutLatePenalty({ ...payload, role: access.role }));
  } catch (error) {
    return handleRouteError(error);
  }
}
