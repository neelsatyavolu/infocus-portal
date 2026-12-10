import { getPlatformAccess, normalizeEmail } from "@/src/lib/platform-admin";
import { prisma } from "@/src/lib/prisma";
import type { ShowManualEditView } from "@/src/lib/show-editor";
import { ShowEditError } from "@/src/server/show-editor-errors";
import { findShowManagerEmail, resolveShowManagers } from "@/src/server/show-manager";

/** Shows (by date) the show manager is editing by hand: auto-start and the 3 AM fallback skip them. */
export async function manualEditDates(showDates: string[]) {
  if (showDates.length === 0) return new Set<string>();
  const rows = await prisma.showManualEdit.findMany({ where: { showDate: { in: showDates } }, select: { showDate: true } });
  return new Set(rows.map((row) => row.showDate));
}

/** That date's show manager, or a super admin / adviser, may turn "editing by hand" on or off. */
export async function canSetManualEdit(email: string, showDate: string) {
  const access = await getPlatformAccess(email);
  if (access.role === "SUPER_ADMIN" || access.role === "ADVISER") return true;
  const { managers } = await resolveShowManagers([showDate]);
  const name = managers[showDate]?.name ?? "";
  if (!name) return false;
  const managerEmail = normalizeEmail(await findShowManagerEmail(name));
  return Boolean(managerEmail) && managerEmail === normalizeEmail(email);
}

/** The card's view: who turned it on and when, plus whether this viewer may change it. */
export async function manualEditView(showDate: string, email: string): Promise<ShowManualEditView> {
  const [row, canSet] = await Promise.all([
    prisma.showManualEdit.findUnique({ where: { showDate } }),
    canSetManualEdit(email, showDate).catch(() => false)
  ]);
  const setBy = row ? await prisma.user.findUnique({ where: { id: row.setById }, select: { name: true, nickname: true } }) : null;
  return {
    on: row !== null,
    setByName: row ? (setBy?.nickname?.trim() || setBy?.name?.trim() || null) : null,
    setAt: row ? row.setAt.toISOString() : null,
    canSet
  };
}

export async function setManualEdit({ userId, email, showDate, on }: { userId: string; email: string; showDate: string; on: boolean }) {
  if (!(await canSetManualEdit(email, showDate))) {
    throw new ShowEditError("Only this show's show manager can change that.", 403);
  }
  if (on) {
    await prisma.showManualEdit.upsert({ where: { showDate }, update: {}, create: { showDate, setById: userId } });
  } else {
    await prisma.showManualEdit.deleteMany({ where: { showDate } });
  }
  return { on };
}
