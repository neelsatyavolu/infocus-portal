import { cache } from "react";
import type { PlatformRole } from "@prisma/client";
import { prisma } from "@/src/lib/prisma";
import { getPlatformRoleForEmail } from "@/src/lib/platform-admin";
import { WRAPPED_RELEASE_AT, wrappedArchetype, wrappedTrackFor } from "@/src/lib/wrapped";
import type { WrappedData } from "@/src/lib/wrapped-types";
import { DEFAULT_CLASS_POLICY } from "@/src/lib/class-policy";
import { getClassPolicy } from "@/src/server/class-policy";
import { loadWrappedStats, semesterOneOf } from "@/src/server/wrapped";

const monthDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const pacificMonthDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "America/Los_Angeles" });

/**
 * Everyone's numbers are taken as of release (12 PM Pacific, Dec 15), so screenshots match and the
 * still-running Christmas board doesn't shift under people. Before release (the super admin's preview)
 * the numbers are live.
 */
export function wrappedSnapshotTime(now: Date = new Date()) {
  return now < WRAPPED_RELEASE_AT ? now : WRAPPED_RELEASE_AT;
}

/** Never falls back to the email address: it can be a student-ID handle, and the share card is public. */
function firstNameOf(name: string | null | undefined) {
  return name?.trim().split(/\s+/)[0] || "InFocus member";
}

export type WrappedOwner = { id: string; name: string | null; email: string | null; role: PlatformRole | null };

export const loadWrappedOwner = cache(async (userId: string): Promise<WrappedOwner | null> => {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true } });
  if (!user) return null;
  return { ...user, role: await getPlatformRoleForEmail(user.email) };
});

/** One member's whole Wrapped. Cached per request so the page and its metadata share one load. */
export const loadWrapped = cache(async (userId: string): Promise<WrappedData | null> => {
  const owner = await loadWrappedOwner(userId);
  if (!owner) return null;
  const now = wrappedSnapshotTime();
  const track = wrappedTrackFor(owner.role);
  const [stats, policy] = await Promise.all([loadWrappedStats(userId, track, now), getClassPolicy().catch(() => DEFAULT_CLASS_POLICY)]);
  const semester = semesterOneOf(now, policy);
  const year = semester.end.getUTCFullYear();
  return {
    ...stats,
    track,
    firstName: firstNameOf(owner.name),
    semesterLabel: "Semester 1",
    rangeLabel: `${monthDay.format(semester.start)} – ${monthDay.format(semester.end)}, ${year}`,
    asOfLabel: pacificMonthDay.format(now),
    archetype: wrappedArchetype(track, stats)
  };
});
