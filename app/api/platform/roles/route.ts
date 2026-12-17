import { PlatformRole } from "@prisma/client";
import { z } from "zod";
import { handleRouteError } from "@/src/lib/api-errors";
import { requireUserId, syncUserProfile } from "@/src/lib/auth";
import { syncNasRoleFolders } from "@/src/lib/drive-user-sync";
import { sendAccountInviteEmail } from "@/src/lib/email";
import { ok } from "@/src/lib/http";
import {
  getPlatformAccess,
  hardcodedPlatformRole,
  normalizeEmail
} from "@/src/lib/platform-admin";
import { prisma } from "@/src/lib/prisma";
import { getRequestKey, limitByKey } from "@/src/lib/rate-limit";
import { listRoleAssignments } from "@/src/server/platform-admin-lists";
import { userDisplayName } from "@/src/lib/user-display";

function getAppBaseUrl(request: Request) {
  const configured = process.env.APP_BASE_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "";
  return configured || new URL(request.url).origin;
}

/** A role gives sign-in access on its own, so someone with no account, role or allowlist entry yet is new to the Portal. */
async function isNewToPortal(email: string) {
  const [account, role, allowed] = await Promise.all([
    prisma.user.findFirst({ where: { email }, select: { id: true } }),
    prisma.platformRoleAssignment.findUnique({ where: { email }, select: { email: true } }),
    prisma.allowedSignupEmail.findUnique({ where: { email }, select: { email: true } })
  ]);
  return !account && !role && !allowed;
}

const payloadSchema = z.object({
  email: z.string().email(),
  role: z.nativeEnum(PlatformRole)
});

export async function GET() {
  try {
    const userId = await requireUserId();
    const user = await syncUserProfile(userId);
    const access = await getPlatformAccess(user.email);

    if (!access.canManageAllowedEmails) {
      throw new Error("FORBIDDEN");
    }

    const roles = await listRoleAssignments();

    return ok(roles);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function POST(request: Request) {
  try {
    const userId = await requireUserId();
    const user = await syncUserProfile(userId);
    const access = await getPlatformAccess(user.email);

    if (!access.canManagePlatformRoles) {
      throw new Error("FORBIDDEN");
    }

    const rate = limitByKey(getRequestKey(request, "platform:roles:write"), { max: 30, windowMs: 60_000 });
    if (!rate.allowed) {
      throw new Error("TOO_MANY_REQUESTS");
    }

    const payload = payloadSchema.parse(await request.json());
    const email = normalizeEmail(payload.email);

    if (hardcodedPlatformRole(email)) {
      throw new Error("BAD_REQUEST");
    }

    if (payload.role === PlatformRole.SUPER_ADMIN) {
      throw new Error("BAD_REQUEST");
    }

    const isNew = await isNewToPortal(email);
    const assignment = await prisma.platformRoleAssignment.upsert({
      where: { email },
      update: {
        role: payload.role,
        category: null
      },
      create: {
        email,
        role: payload.role,
        category: null
      }
    });

    await syncNasRoleFolders();

    let emailed = 0;
    if (isNew) {
      const mail = await sendAccountInviteEmail({
        recipients: [email],
        signInUrl: `${getAppBaseUrl(request).replace(/\/$/, "")}/sign-in`,
        recipientName: null,
        inviterName: userDisplayName(user) || user.email || "An InFocus producer"
      });
      emailed = mail.sent;
    }

    return ok({ ...assignment, emailed }, 201);
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const userId = await requireUserId();
    const user = await syncUserProfile(userId);
    const access = await getPlatformAccess(user.email);

    if (!access.canManagePlatformRoles) {
      throw new Error("FORBIDDEN");
    }

    const rate = limitByKey(getRequestKey(request, "platform:roles:write"), { max: 30, windowMs: 60_000 });
    if (!rate.allowed) {
      throw new Error("TOO_MANY_REQUESTS");
    }

    const { searchParams } = new URL(request.url);
    const email = normalizeEmail(searchParams.get("email"));

    if (!email || hardcodedPlatformRole(email)) {
      throw new Error("BAD_REQUEST");
    }

    await prisma.platformRoleAssignment.delete({
      where: { email }
    });

    await syncNasRoleFolders();

    return ok({ deleted: true });
  } catch (error) {
    return handleRouteError(error);
  }
}
