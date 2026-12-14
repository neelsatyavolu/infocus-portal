import type { PlatformRole } from "@prisma/client";

export const REJECTED_PACKAGE_MESSAGE =
  "This package was rejected. Nothing more can be turned in, and the Final Cut counts as 0.";

/** Executive producers, the adviser and the super admin may reject a package (and undo it). */
export function mayRejectPackage(role: PlatformRole | null) {
  return role === "EXECUTIVE_PRODUCER" || role === "ADVISER" || role === "SUPER_ADMIN";
}

/**
 * Admin → Overview can reopen turn-in for one package after the semester's last turn-in day:
 * the semester close applies again once `reopenedUntil` passes. A rejected package stays closed.
 */
export function turnInReopenedFor(
  row: { turnInReopenedUntil?: Date | string | null; rejectedAt?: Date | string | null },
  now: Date
) {
  if (row.rejectedAt || !row.turnInReopenedUntil) return false;
  return new Date(row.turnInReopenedUntil).getTime() > now.getTime();
}
