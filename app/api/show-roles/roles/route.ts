import { z } from "zod";
import { requireUserId, syncUserProfile } from "@/src/lib/auth";
import { handleRouteError } from "@/src/lib/api-errors";
import { fail, okNoStore } from "@/src/lib/http";
import { getPlatformAccess, hasPlatformRole } from "@/src/lib/platform-admin";
import { getProgramConfig, updateProgramConfig } from "@/src/server/program-settings";
import { isBackupRole, MAX_BACKUPS, MAX_ROLE_NAME_LENGTH, MAX_ROLES } from "@/src/show-roles/lib/constants";

const rolesSchema = z.object({
  roles: z.array(z.string().trim().min(1, "Role names can't be empty.").max(MAX_ROLE_NAME_LENGTH))
    .min(1, "Keep at least one role.").max(MAX_ROLES)
    .refine((roles) => new Set(roles.map((role) => role.toLowerCase())).size === roles.length, "Each role needs a different name.")
    .refine((roles) => !roles.some(isBackupRole), "Backups are set by the backup count, not as a role."),
  backupCount: z.number().int().min(0).max(MAX_BACKUPS)
});

/** Same people who can assign show roles. */
async function requireShowRolesEditor() {
  const userId = await requireUserId();
  const user = await syncUserProfile(userId);
  const access = await getPlatformAccess(user.email);
  if (!hasPlatformRole(access.role, "ASSOCIATE_PRODUCER")) throw new Error("FORBIDDEN");
}

/** The Show's crew roles and backup count. */
export async function GET() {
  try {
    await requireShowRolesEditor();
    return okNoStore({ showRoles: (await getProgramConfig()).showRoles });
  } catch (error) {
    return handleRouteError(error);
  }
}

/** Replaces the crew roles. Past shows keep their saved assignments; removed roles just stop showing. */
export async function PUT(request: Request) {
  try {
    await requireShowRolesEditor();
    const parsed = rolesSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Invalid roles.", 400);
    const config = await updateProgramConfig({ showRoles: parsed.data });
    return okNoStore({ showRoles: config.showRoles });
  } catch (error) {
    return handleRouteError(error);
  }
}
