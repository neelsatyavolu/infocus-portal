import { prisma } from "@/src/lib/prisma";
import type { ApplicationsViewer } from "@/src/server/applications/access";

/** The viewer's own overview note from the stored { [userId]: { text, at } }, or "". */
export function myOverviewNote(value: unknown, userId: string) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return "";
  const entry = (value as Record<string, unknown>)[userId];
  const text = entry && typeof entry === "object" ? (entry as { text?: unknown }).text : null;
  return typeof text === "string" ? text : "";
}

/**
 * A reviewer's private quick take on one applicant; empty text removes it. One jsonb update, so
 * two reviewers saving at once never overwrite each other's notes.
 */
export async function setOverviewNote(viewer: ApplicationsViewer, applicationId: string, text: string) {
  const exists = await prisma.application.findUnique({ where: { id: applicationId }, select: { id: true } });
  if (!exists) throw new Error("NOT_FOUND");
  const clean = text.trim();
  if (!clean) {
    await prisma.$executeRaw`UPDATE "applications" SET "overviewNotes" = COALESCE("overviewNotes", '{}'::jsonb) - ${viewer.userId}::text WHERE "id" = ${applicationId}`;
    return;
  }
  const at = new Date().toISOString();
  await prisma.$executeRaw`UPDATE "applications" SET "overviewNotes" = COALESCE("overviewNotes", '{}'::jsonb) || jsonb_build_object(${viewer.userId}::text, jsonb_build_object('text', ${clean}::text, 'at', ${at}::text)) WHERE "id" = ${applicationId}`;
}
