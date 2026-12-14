import type { PackageCategory, PlatformRole } from "@prisma/client";

type GroupVisibilityRow = {
  assignedProducerUserId?: string | null;
  assignedExecutiveProducerUserId?: string | null;
  category?: PackageCategory | null;
};

/**
 * Groups roster filter. Executive producers, the adviser, and super-admin
 * always see every package. Associates only see groups assigned to them
 * (or their category when a group has no assigned AP).
 */
export function filterGroupsForViewer<T extends GroupVisibilityRow>(
  rows: T[],
  viewer: {
    platformRole: PlatformRole | null;
    currentUserId: string;
    producerCategory: PackageCategory | null;
  }
): T[] {
  if (viewer.platformRole !== "ASSOCIATE_PRODUCER") {
    return rows;
  }

  return rows.filter((row) => {
    if (row.assignedProducerUserId) {
      return row.assignedProducerUserId === viewer.currentUserId;
    }
    if (viewer.producerCategory) {
      return !row.category || row.category === viewer.producerCategory;
    }
    return true;
  });
}

export function isGroupAssignedToViewer<
  T extends {
    assignedProducerUserId?: string | null;
    assignedExecutiveProducerUserId?: string | null;
  }
>(row: T, currentUserId: string) {
  return (
    row.assignedProducerUserId === currentUserId ||
    row.assignedExecutiveProducerUserId === currentUserId
  );
}

type PrimaryGroupRow = {
  assignedProducerUserId?: string | null;
  assignedExecutiveProducerUserId?: string | null;
  approvalStage?: string | null;
  queuedForAir?: boolean;
  notForAir?: boolean;
  /** An executive rejected the package. */
  rejected?: boolean;
  finalCutGraded?: boolean;
  finalCutGradesPublished?: boolean;
};

/**
 * A package is wrapped up once its Final Cut is graded, those grades are published, and it is
 * queued to air (or a producer marked it "Don't queue"). A rejected package is wrapped up too.
 */
export function isPackageWrappedUp(row: {
  queuedForAir?: boolean;
  notForAir?: boolean;
  rejected?: boolean;
  finalCutGraded?: boolean;
  finalCutGradesPublished?: boolean;
}) {
  if (row.rejected) return true;
  return Boolean((row.queuedForAir || row.notForAir) && row.finalCutGraded && row.finalCutGradesPublished);
}

/**
 * Groups tiles: assigned packages stay expanded. Execs, super-admin, and the
 * adviser also keep Initial Cut Stage 3 and Final Cut out of Other groups
 * until the package is wrapped up (graded, grades published, queued); a graded
 * Final Cut whose grades aren't published stays in review at any approval stage.
 * The adviser also keeps Stage 2 (adviser review) expanded.
 */
export function isPrimaryGroupForViewer(
  row: PrimaryGroupRow,
  viewer: { currentUserId: string; platformRole: PlatformRole | null }
) {
  // Rejected packages wait on no one, so they always sit in Other groups.
  if (row.rejected) return false;
  if (isGroupAssignedToViewer(row, viewer.currentUserId)) return true;

  const role = viewer.platformRole;
  if (role !== "EXECUTIVE_PRODUCER" && role !== "SUPER_ADMIN" && role !== "ADVISER") {
    return false;
  }
  if (isPackageWrappedUp(row)) return false;
  if (row.finalCutGraded) return true;
  if (row.approvalStage === "EXECUTIVE_REVIEW" || row.approvalStage === "APPROVED") {
    return true;
  }
  return role === "ADVISER" && row.approvalStage === "ADVISER_REVIEW";
}
