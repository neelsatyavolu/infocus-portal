import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { PackagesToolbar } from "@/components/home/packages-toolbar";
import { StudentHome } from "@/components/home/student-home";
import { ExecutiveReviewPanel } from "@/components/home/executive-review-panel";
import { ExecutiveWeekPanel } from "@/components/home/executive-week-panel";
import { PackageStageNav } from "@/components/package-cycle/package-stage-nav";
import { PhoneTabBar } from "@/components/shell/phone-tab-bar";
import { AppSidebar } from "@/components/shell/app-sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { DashboardUpNext } from "@/src/server/dashboard-data";

vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ prefetch: () => undefined })
}));
vi.mock("@/src/lib/prisma", () => ({ prisma: {} }));

const now = new Date("2026-12-11T17:00:00Z");
const work: DashboardUpNext = {
  cycleNumber: 3, groupTopic: "Library", memberNames: ["Abby"], producerName: "Sage",
  finalCutDate: null, checkInsDone: 3, checkInsTotal: 4,
  stages: [
    { key: "initialCut", label: "Initial Cut", done: true, status: "stage-2", dueDate: null },
    { key: "finalCut", label: "Final Cut", done: false, status: "locked", dueDate: null }
  ]
};

function home(upNext: DashboardUpNext | null) {
  return renderToStaticMarkup(
    <StudentHome now={now} firstName="Abby" upNext={upNext} activity={[]} snapshot={null} peopleLine={null} />
  );
}

describe("Portal Home", () => {
  it("lists every section in the sidebar and marks the current page once", () => {
    const html = renderToStaticMarkup(
      <TooltipProvider>
        <AppSidebar
          navigation={{
            tabs: [{ id: "groups", href: "/groups", label: "Groups" }],
            pathname: "/groups", onMeetHost: false,
            signals: { groups: { count: 5, label: "5 groups need you", dotTone: "new" } },
            sections: [
              { label: "Producing", items: [{ id: "groups", href: "/groups", label: "Groups" }, { id: "people", href: "/members", label: "People" }] },
              { label: "footer", items: [{ id: "settings", href: "/settings", label: "Settings" }] }
            ]
          }}
          onSearch={() => {}} account={null}
        />
      </TooltipProvider>
    );
    expect(html).toContain("Producing");
    expect(html).not.toContain(">footer<");
    for (const href of ["/groups", "/members", "/settings"]) expect(html).toContain(`href="${href}"`);
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    const tab = html.match(/<a [^>]*href="\/groups"[^>]*>.*?<\/a>/)?.[0] ?? "";
    expect(tab).toContain('aria-current="page"');
    expect(tab).toMatch(/Groups.*>5<\/span>/);
    expect(tab).toContain("5 groups need you");
  });

  it("opens More from the phone tab bar without mounting a sidebar", () => {
    const html = renderToStaticMarkup(
      <PhoneTabBar navigation={{
        tabs: [{ id: "dashboard", href: "/dashboard", label: "Home" }],
        sections: [{ label: "Class", items: [{ id: "announcements", href: "/announcements", label: "Announcements" }] }],
        signals: {}, pathname: "/dashboard", onMeetHost: false
      }} />
    );
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain("More");
    expect(html).not.toContain("app-sidebar");
  });

  it.each([1, 2, 3])("allows the full Initial Cut stage %i badge to wrap", (number) => {
    const stage = `Initial Cut · Stage ${number}`;
    const html = renderToStaticMarkup(
      <ExecutiveReviewPanel now={now} rows={[{
        key: "cut", topic: "Garden", members: "Sage", stage, waitingOn: "Execs",
        href: `/groups/cut/initial-stage-${number}`, waitingSince: null, dueAt: null, forViewer: true
      }]} />
    );
    expect(html).toContain(`title="${stage}"`);
    expect(html).toContain("whitespace-normal!");
    expect(html).not.toContain(`truncate">${stage}`);
  });

  it.each(["grid", "list"] as const)("renders both producer layout icons with %s active", (view) => {
    const html = renderToStaticMarkup(
      <PackagesToolbar workspaceId="sample" workspaces={[{ id: "sample", name: "News" }]}
        sort="recent" view={view} showViewControls />
    );
    expect(html).toContain("lucide-layout-grid");
    expect(html).toContain("lucide-list");
    expect(html).toContain('title="Grid view"');
    expect(html).toContain('title="List view"');
    const layout = html.split('aria-label="Layout"')[1];
    expect(layout.match(/<a [^>]*aria-current="page"[^>]*>/)?.[0]).toContain(`view=${view}"`);
  });

  it("sends students to their open stage through review, never to producer tools", () => {
    const html = home(work);
    expect(html).toContain("Good morning, Abby");
    expect(html).toContain("Adviser review");
    expect(html).toContain('href="/initial-cut"');
    expect(html).not.toContain('href="/final-cut"');
    expect(html).not.toContain('href="/groups"');
    expect(html).not.toContain('href="/show-roles"');
  });

  it("offers a guide without a group, and a link back to a submitted Final Cut", () => {
    expect(home(null)).toContain('href="/information"');
    const html = home({ ...work, stages: [{ ...work.stages[1], done: true, status: "submitted" }] });
    expect(html).toContain("All stages submitted");
    expect(html).toContain("View Final Cut");
  });

  it("opens a review on its Groups page and links the schedule to the calendar", () => {
    const html = renderToStaticMarkup(
      <ExecutiveReviewPanel now={now} rows={[{
        key: "story", topic: "School garden", members: "Sage", stage: "Pitch", waitingOn: "Execs",
        href: "/groups/story/pitching", waitingSince: null, dueAt: null, forViewer: true
      }]} />
    );
    expect(html).toContain('href="/groups/story/pitching"');
    expect(html).not.toContain('role="dialog"');
    const schedule = renderToStaticMarkup(<ExecutiveWeekPanel today="2026-12-30" events={[]} deadlines={[]} />);
    expect(schedule).toContain('href="/master-calendar"');
    expect(schedule).toContain("Tuesday, January 5, 2027");
  });

  it("links the unlocked stages and keeps the next step visible but disabled", () => {
    const html = renderToStaticMarkup(<PackageStageNav cycle={null} pathname="/a-roll"
      unlocked={{ "a-roll": true, "initial-cut": false, "final-cut": false }}
      statuses={{ brainstorming: "approved", "a-roll": "pending", "initial-cut": "locked", "final-cut": "locked" }}
      unread={null} remainingExecutiveSignoffs={null} extensionRequestsAwaiting={0} showExtensionRequests />);
    expect(html).toContain('href="/a-roll"');
    expect(html).toContain('aria-current="page"');
    expect(html).toContain('href="/extension-requests"');
    expect(html).not.toContain('href="/initial-cut"');
    expect(html).toContain('aria-disabled="true"');
  });
});
