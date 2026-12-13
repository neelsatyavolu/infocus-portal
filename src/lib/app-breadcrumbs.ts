import { FOLDER_PATH_SEP, folderPathSegments } from "@/src/lib/project-folders";

export type AppBreadcrumb = {
  label: string;
  href?: string;
};

export function formatSegmentLabel(segment: string) {
  return segment
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

/** Breadcrumb labels that differ from the title-cased slug, so crumbs match the sidebar. */
export const SEGMENT_LABELS: Record<string, string> = {
  "a-roll": "A-roll/B-roll",
  admin: "Admin Dashboard",
  livestreams: "Livestream Tracker",
  "package-cycles": "Cycle Dates",
  "package-progress": "Package Cycle",
  pa: "PA",
  "show-roles": "The Show",
  "social-media": "Instagram Post Maker"
};

/** Parent routes that have their own page, so their crumb can link back to it. */
const LINKABLE_PARENT_ROUTES = new Set(["/announcements", "/managers", "/meetings", "/publishing-queue"]);

/** Database ids (cuid) and other long tokens with digits are not readable labels. */
export function isIdSegment(segment: string) {
  return /^c[a-z0-9]{20,}$/i.test(segment) || (segment.length > 20 && /\d/.test(segment));
}

export function segmentLabel(segment: string) {
  if (isIdSegment(segment)) {
    return "Details";
  }
  return SEGMENT_LABELS[segment] ?? formatSegmentLabel(segment);
}

/** Fallback crumbs for routes without their own builder: one crumb per path segment. */
export function buildGenericBreadcrumbs(segments: string[]): AppBreadcrumb[] {
  if (segments.length === 0) {
    return [{ label: "Dashboard" }];
  }

  return segments.map((segment, index) => {
    const path = `/${segments.slice(0, index + 1).join("/")}`;
    const isLast = index === segments.length - 1;
    return !isLast && LINKABLE_PARENT_ROUTES.has(path)
      ? { label: segmentLabel(segment), href: path }
      : { label: segmentLabel(segment) };
  });
}

type ProjectCrumbFolder = { id: string; name: string };

function folderCrumbs(
  projectId: string,
  folderName: string,
  folders: ProjectCrumbFolder[],
  linkLast: boolean
): AppBreadcrumb[] {
  const parts = folderPathSegments(folderName);
  return parts.map((segment, index) => {
    const path = parts.slice(0, index + 1).join(FOLDER_PATH_SEP);
    const folder = folders.find((entry) => entry.name === path);
    const linkable = folder && (linkLast || index < parts.length - 1);
    return linkable
      ? { label: segment, href: `/projects/${projectId}?scope=active&folderId=${folder.id}` }
      : { label: segment };
  });
}

/**
 * Project pages: workspace / project, then on review the asset's folder path and the asset, or on
 * asset pages "Assets" and the open folder's path (its last segment unlinked).
 */
export function buildProjectBreadcrumbs(input: {
  projectId: string;
  /** Set on review routes (/projects/:id/review/:mediaId). */
  mediaId: string | null;
  workspace: { id: string; name: string } | null;
  projectName: string | null;
  folders: ProjectCrumbFolder[];
  currentAsset: { title: string; folderName: string | null } | null;
  /** The folder open on an asset page (scope=active&folderId=…), if any. */
  currentFolderName: string | null;
}): AppBreadcrumb[] {
  const { projectId, mediaId, folders } = input;
  const crumbs: AppBreadcrumb[] = [
    {
      label: input.workspace?.name ?? "Workspace",
      href: input.workspace ? `/dashboard?workspaceId=${input.workspace.id}` : "/dashboard"
    },
    { label: input.projectName ?? "Project", href: `/projects/${projectId}` }
  ];
  if (mediaId) {
    const assetFolders = input.currentAsset?.folderName
      ? folderCrumbs(projectId, input.currentAsset.folderName, folders, true)
      : [];
    return [
      ...crumbs,
      ...assetFolders,
      { label: input.currentAsset?.title ?? "Asset", href: `/projects/${projectId}/review/${mediaId}` }
    ];
  }
  const openFolder = input.currentFolderName ? folderCrumbs(projectId, input.currentFolderName, folders, false) : [];
  return [...crumbs, { label: "Assets", href: `/projects/${projectId}` }, ...openFolder];
}
