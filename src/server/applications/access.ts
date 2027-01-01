import type { PlatformRole } from "@prisma/client";
import { requireUserId, syncUserProfile } from "@/src/lib/auth";
import { getPlatformAccess, normalizeEmail, PACKAGE_ADVISER_EMAIL, PLATFORM_SUPER_ADMIN_EMAIL } from "@/src/lib/platform-admin";
import { isExecutiveProducer } from "@/src/lib/platform-roles";
import { prisma } from "@/src/lib/prisma";
import { roundVoters, scopeViewerToRound } from "@/src/lib/applications/round-reviewers";
import { isTestStudentEmail } from "@/src/lib/test-student";

/**
 * Applicant Portal access. Reviewers (EPs, super admin, adviser) read everything; managers and
 * voters are EPs + super admin only (the adviser views, never votes or edits). Everyone else applies.
 * Each round is further limited to the execs who held the role when it was created (reviewerIds).
 */
export type ApplicationsViewer = {
  userId: string;
  name: string;
  email: string | null;
  role: PlatformRole | null;
  isReviewer: boolean;
  canManage: boolean;
  /** The hidden Test Student (src/lib/test-student.ts): applies like any student; its applications are Mock. */
  isTest: boolean;
};

export function reviewerRole(role: PlatformRole | null) {
  return role === "EXECUTIVE_PRODUCER" || role === "SUPER_ADMIN" || role === "ADVISER";
}

export async function getApplicationsViewer(): Promise<ApplicationsViewer> {
  const userId = await requireUserId({ whileClosed: true });
  const user = await syncUserProfile(userId);
  const { role } = await getPlatformAccess(user.email);
  return {
    userId: user.id,
    name: user.name?.trim() || user.email || "You",
    email: user.email ?? null,
    role,
    isReviewer: reviewerRole(role),
    canManage: isExecutiveProducer(role),
    isTest: isTestStudentEmail(user.email)
  };
}

/** What a check is about. A round-scoped check only passes for that round's original execs (and the adviser, to view). */
export type ReviewScope = { roundId: string } | { applicationId: string } | { noteId: string };

async function scopeRoundId(scope: ReviewScope) {
  if ("roundId" in scope) return scope.roundId;
  if ("applicationId" in scope) {
    const application = await prisma.application.findUnique({ where: { id: scope.applicationId }, select: { roundId: true } });
    if (!application) throw new Error("NOT_FOUND");
    return application.roundId;
  }
  const note = await prisma.applicationReviewNote.findUnique({ where: { id: scope.noteId }, select: { application: { select: { roundId: true } } } });
  if (!note) throw new Error("NOT_FOUND");
  return note.application.roundId;
}

/** The viewer's rights on one round (see scopeViewerToRound). */
export async function viewerForRound(viewer: ApplicationsViewer, roundId: string) {
  const round = await prisma.applicationRound.findUnique({ where: { id: roundId }, select: { reviewerIds: true } });
  if (!round) throw new Error("NOT_FOUND");
  return scopeViewerToRound(viewer, round.reviewerIds);
}

async function scopedViewer(scope?: ReviewScope) {
  const viewer = await getApplicationsViewer();
  if (!scope || !viewer.isReviewer) return viewer;
  return viewerForRound(viewer, await scopeRoundId(scope));
}

export async function requireReviewer(scope?: ReviewScope) {
  const viewer = await scopedViewer(scope);
  if (!viewer.isReviewer) throw new Error("FORBIDDEN");
  return viewer;
}

export async function requireManager(scope?: ReviewScope) {
  const viewer = await scopedViewer(scope);
  if (!viewer.canManage) throw new Error("FORBIDDEN");
  return viewer;
}

/** The voters on one round: today's EPs and super admin who were also execs when it was created. */
export async function listRoundVoters(reviewerIds: readonly string[]) {
  return roundVoters(await listVoters(), reviewerIds);
}

/** Everyone whose vote counts: executive producers and the super admin (never the adviser). */
export async function listVoters() {
  const assignments = await prisma.platformRoleAssignment.findMany({
    where: { role: { in: ["EXECUTIVE_PRODUCER", "SUPER_ADMIN"] } },
    select: { email: true }
  });
  const emails = new Set(assignments.map((row) => normalizeEmail(row.email)).filter(Boolean));
  if (PLATFORM_SUPER_ADMIN_EMAIL) emails.add(PLATFORM_SUPER_ADMIN_EMAIL);
  // The hardcoded adviser wins over any assignment row, and the adviser never votes.
  if (PACKAGE_ADVISER_EMAIL) emails.delete(PACKAGE_ADVISER_EMAIL);
  if (emails.size === 0) return [];
  const users = await prisma.user.findMany({
    where: { OR: [...emails].map((email) => ({ email: { equals: email, mode: "insensitive" as const } })) },
    select: { id: true, name: true, email: true }
  });
  const seen = new Set<string>();
  return users
    .filter((user) => {
      const email = normalizeEmail(user.email);
      if (seen.has(email)) return false;
      seen.add(email);
      return true;
    })
    .map((user) => ({ id: user.id, name: user.name?.trim() || user.email || "Producer" }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
