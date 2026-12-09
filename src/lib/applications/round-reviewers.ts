import type { PlatformRole } from "@prisma/client";

type ScopableViewer = { userId: string; role: PlatformRole | null; isReviewer: boolean; canManage: boolean };

/**
 * A round belongs to the execs who held the role when it was created (`reviewerIds`). Anyone else
 * loses reviewer and manager rights on it. The adviser views every round but never manages.
 */
export function scopeViewerToRound<T extends ScopableViewer>(viewer: T, reviewerIds: readonly string[]): T {
  const isOriginal = reviewerIds.includes(viewer.userId);
  return {
    ...viewer,
    isReviewer: viewer.isReviewer && (isOriginal || viewer.role === "ADVISER"),
    canManage: viewer.canManage && isOriginal
  };
}

/** The round's voters: today's voters who were also execs when the round was created. */
export function roundVoters<T extends { id: string }>(voters: readonly T[], reviewerIds: readonly string[]): T[] {
  return voters.filter((voter) => reviewerIds.includes(voter.id));
}
