import type { Metadata } from "next";
import { type PlatformRole } from "@prisma/client";
import { HomeHero, ShowLinks } from "@/components/home/home-hero";
import { MyPackageStrip } from "@/components/home/my-package-strip";
import { ProducerPackages } from "@/components/home/producer-packages";
import { ExecutiveHome } from "@/components/home/executive-home";
import { StudentHome } from "@/components/home/student-home";
import { GradePanel } from "@/components/home/grade-panel";
import { ExecutiveReviewPanel } from "@/components/home/executive-review-panel";
import { ExecutiveOverviewPanel } from "@/components/home/executive-overview-panel";
import { loadProducerHomeGroups } from "@/src/server/producer-home";
import { getSemesterFinalGrade } from "@/src/server/semester-grades";
import { normalizeSort, normalizeView, packagePeopleLine, plural, type SortValue } from "@/components/home/home-format";
import { isAppReviewEmail } from "@/src/lib/app-review";
import { getCurrentAppUser } from "@/src/lib/current-app-user";
import { userDisplayName } from "@/src/lib/user-display";
import { buildPlatformAccess, hasPlatformRole } from "@/src/lib/platform-admin";
import { prisma } from "@/src/lib/prisma";
import {
  getDashboardData as fetchDashboardPanels,
  loadStudentDashboardSnapshot,
  type StudentDashboardSnapshot
} from "@/src/server/dashboard-data";
import { loadHomePackage } from "@/src/server/nav-status";
import { loadExecutiveDashboard } from "@/src/server/executive-dashboard";
import { buildWorkspaceAccessWhere } from "@/src/server/workspace-access";
import { getProgramConfig } from "@/src/server/program-settings";
import { workTurnInClosingSoon } from "@/src/lib/work-turn-in";
import { canOpenWrapped } from "@/src/lib/wrapped";
import { WrappedHomeCard } from "@/components/wrapped/wrapped-home-card";
import { WrappedHomePopup } from "@/components/wrapped/wrapped-home-popup";

type DashboardPageProps = {
  searchParams: Promise<{ workspaceId?: string; sort?: string; view?: string }>;
};

type WorkspaceViewer = { userId: string; platformRole: PlatformRole | null; email: string | null };

const projectSelect = {
  id: true,
  name: true,
  updatedAt: true,
  _count: {
    select: {
      mediaItems: true
    }
  }
} as const;

// `id` breaks name ties so the picker's first workspace and the one whose projects load agree.
const workspaceOrder = [{ name: "asc" as const }, { id: "asc" as const }];

/** Every workspace the viewer can open, for the picker (no projects). */
function loadWorkspaces({ userId, platformRole, email }: WorkspaceViewer) {
  return prisma.workspace.findMany({
    where: buildWorkspaceAccessWhere({ userId, platformRole, email }),
    select: {
      id: true,
      name: true,
      members: {
        where: {
          userId
        },
        select: {
          role: true
        },
        take: 1
      }
    },
    orderBy: workspaceOrder
  });
}

/**
 * Projects of the workspace the page will show: ?workspaceId= when the viewer can open it, else
 * their first workspace, the same pick the page makes from the list. Runs beside loadWorkspaces,
 * so only one workspace's projects (and media counts) load.
 */
function loadSelectedWorkspaceProjects(viewer: WorkspaceViewer, workspaceId: string | undefined) {
  const access = buildWorkspaceAccessWhere(viewer);
  return prisma.workspace.findFirst({
    where: workspaceId ? { AND: [access, { id: workspaceId }] } : access,
    orderBy: workspaceOrder,
    select: { id: true, projects: { orderBy: { createdAt: "desc" }, select: projectSelect } }
  });
}

async function projectsForWorkspace(
  workspaceId: string,
  preloaded: Awaited<ReturnType<typeof loadSelectedWorkspaceProjects>>
) {
  if (preloaded?.id === workspaceId) {
    return preloaded.projects;
  }
  // ?workspaceId= named a workspace the viewer can't open; the page falls back to their first.
  return prisma.project.findMany({ where: { workspaceId }, orderBy: { createdAt: "desc" }, select: projectSelect });
}

function canCreateInWorkspace(role: string | undefined) {
  if (!role) {
    return false;
  }

  return role === "OWNER_ADMIN" || role === "EDITOR";
}

function sortProjects<T extends { name: string; updatedAt: Date; _count: { mediaItems: number } }>(
  projects: T[],
  sortValue: SortValue
) {
  return [...projects].sort((a, b) => {
    if (sortValue === "recent") {
      return b.updatedAt.getTime() - a.updatedAt.getTime();
    }

    if (sortValue === "size") {
      return b._count.mediaItems - a._count.mediaItems;
    }

    return a.name.localeCompare(b.name);
  });
}

/**
 * A failed snapshot shows inline errors on Home's Grade and This week panels instead of taking
 * the whole page to the error screen (and never turns a student into the producer view).
 */
async function loadSnapshotOrNull(
  userId: string,
  platformRole: PlatformRole | null
): Promise<StudentDashboardSnapshot | null> {
  try {
    return await loadStudentDashboardSnapshot(userId, { platformRole });
  } catch (error) {
    console.error("Failed to load the student dashboard snapshot:", error);
    return null;
  }
}

export const metadata: Metadata = { title: "Home" };

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const [{ workspaceId, sort, view }, currentAppUser] = await Promise.all([searchParams, getCurrentAppUser()]);
  const { userId, user, platformRole } = currentAppUser;
  const access = buildPlatformAccess(platformRole);
  // The App Review account sees its sample workspace's projects, not a (blank) student snapshot.
  const isReviewAccount = isAppReviewEmail(user.email);
  const isStudent = !access.canManageWorkspaces && !isReviewAccount;
  // Executives, the adviser and super admin (the people Groups shows "Needs you" to) get their
  // own home. It loads first, in its own waves, so it never competes with the loaders below for
  // the Workers connection pool; they then reuse the cached cycles.
  const now = new Date();
  const executive = !isReviewAccount && hasPlatformRole(platformRole, "EXECUTIVE_PRODUCER")
    ? await loadExecutiveDashboard({ userId, role: platformRole }, now)
    : null;
  // Associate producers: their own groups and, like students, their grade estimate.
  const isAssociate = !executive && access.canManageWorkspaces && !isReviewAccount;
  const associateGroupsPromise = isAssociate ? loadProducerHomeGroups({ userId, role: platformRole }, now) : Promise.resolve(null);
  // The student snapshot and up next don't depend on workspaces, so start everything at once.
  const viewer = { userId, platformRole, email: user.email };
  const workspacesPromise = loadWorkspaces(viewer);
  // Only the App Review account's Home lists projects.
  const selectedProjectsPromise = isReviewAccount ? loadSelectedWorkspaceProjects(viewer, workspaceId) : Promise.resolve(null);
  const viewerName = userDisplayName(user) || user.name;
  const [workspaces, dashboardPanels, snapshot, selectedProjects, finalGrade, associateGroups, turnInClosing] = await Promise.all([
    workspacesPromise,
    fetchDashboardPanels({
      userId,
      userName: viewerName,
      packageStatus: isReviewAccount ? undefined : loadHomePackage(userId).catch(() => null),
      userEmail: user.email,
      workspaceIds: workspacesPromise.then((loaded) => loaded.map((workspace) => workspace.id))
    }),
    isStudent || isAssociate ? loadSnapshotOrNull(userId, platformRole) : Promise.resolve(null),
    selectedProjectsPromise,
    isStudent ? getSemesterFinalGrade(userId).catch(() => null) : Promise.resolve(null),
    associateGroupsPromise,
    isStudent
      ? getProgramConfig()
          .then(({ schoolYears }) => workTurnInClosingSoon(schoolYears, now))
          .catch(() => null)
      : Promise.resolve(null)
  ]);
  const { upNext, activity } = dashboardPanels;
  const peopleLine = upNext ? packagePeopleLine({ memberNames: upNext.memberNames, producerName: upNext.producerName }) : null;
  const firstName = (viewerName || "").trim().split(/\s+/)[0] || null;

  // Out for everyone from 12 PM Pacific Dec 15 (the super admin sees it early). The popup shows
  // once per browser; the card stays so it's one tap to rewatch.
  const wrappedCard = canOpenWrapped(platformRole, now) ? (
    <>
      <WrappedHomeCard />
      <WrappedHomePopup />
    </>
  ) : null;

  if (isStudent) {
    return (
      <>
        {wrappedCard}
        <StudentHome now={now} firstName={firstName} upNext={upNext} activity={activity} snapshot={snapshot} peopleLine={peopleLine} finalGrade={finalGrade} turnInClosing={turnInClosing} />
      </>
    );
  }

  // Producers: what waits on them, then their own package. Projects open from Groups and reviews.
  if (!isReviewAccount) {
    const myPackage = upNext ? <MyPackageStrip upNext={upNext} peopleLine={peopleLine ?? ""} /> : null;
    return (
      <>
        {wrappedCard}
        {executive ? (
          <ExecutiveHome firstName={firstName} dashboard={executive} now={now} myPackage={myPackage} />
        ) : (
          <div className="space-y-4 [&>header]:mb-8">
            <HomeHero now={now} firstName={firstName} actions={<ShowLinks />}>
              <p>{upNext ? `Your package this cycle is ${upNext.groupTopic?.trim() || "untitled"}.` : "Shows Wed & Fri"}</p>
            </HomeHero>
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1.86fr)_minmax(21rem,1fr)]">
              <ExecutiveReviewPanel rows={associateGroups?.reviewQueue ?? null} now={now} />
              <GradePanel snapshot={snapshot} />
            </div>
            <ExecutiveOverviewPanel title="Your groups" overview={associateGroups?.overview ?? null} />
            {myPackage}
          </div>
        )}
      </>
    );
  }

  const selectedWorkspace = workspaces.find((workspace) => workspace.id === workspaceId) ?? workspaces[0] ?? null;
  const selectedWorkspaceRole = selectedWorkspace?.members[0]?.role;
  const sortValue = normalizeSort(sort);
  const projects = selectedWorkspace
    ? sortProjects(await projectsForWorkspace(selectedWorkspace.id, selectedProjects), sortValue)
    : [];
  const canCreate = access.canManageWorkspaces && selectedWorkspace !== null && canCreateInWorkspace(selectedWorkspaceRole);
  const accountName = userDisplayName(user) || `${(user.email ?? "Your").split("@")[0]}'s Account`;
  // Only producers can ever add projects; for them, say who in the workspace can.
  const createHint = !canCreate && access.canManageWorkspaces ? "Workspace owners and editors can add projects." : null;
  const description = selectedWorkspace
    ? `${plural(projects.length, "project")} · ${plural(workspaces.length, "workspace")} · Shows Wed & Fri`
    : "Projects show here once you're added to a workspace.";

  return (
    <>
      {wrappedCard}
      <ProducerPackages
        eyebrow={access.canManageWorkspaces ? "Packages" : "Dashboard"}
        title={selectedWorkspace?.name ?? accountName}
        description={description}
        selectedWorkspace={selectedWorkspace ? { id: selectedWorkspace.id, name: selectedWorkspace.name } : null}
        workspaces={workspaces.map((workspace) => ({ id: workspace.id, name: workspace.name }))}
        projects={projects}
        sort={sortValue}
        view={normalizeView(view)}
        canCreate={canCreate}
        createHint={createHint}
        canDelete={access.canManageWorkspaces}
        upNext={upNext}
        peopleLine={peopleLine}
        activity={activity}
      />
    </>
  );
}
