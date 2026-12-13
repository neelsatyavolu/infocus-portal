import type { ReactNode } from "react";
import { HomeHero, ShowLinks } from "@/components/home/home-hero";
import { pacificDateKey } from "@/src/lib/deadlines";
import { ExecutiveNeedsPanel } from "@/components/home/executive-needs-panel";
import { ExecutiveOverviewPanel } from "@/components/home/executive-overview-panel";
import { ExecutiveWeekPanel } from "@/components/home/executive-week-panel";
import { ExecutiveReviewPanel } from "@/components/home/executive-review-panel";
import { ExecutiveGradingPanel } from "@/components/home/executive-grading-panel";
import { ExecutiveShowsPanel } from "@/components/home/executive-shows-panel";
import { ExecutiveLivestreamsPanel } from "@/components/home/executive-livestreams-panel";
import { ExecutiveActivityPanel } from "@/components/home/executive-activity-panel";
import type { ExecutiveDashboard, WeekDeadline } from "@/src/server/executive-dashboard";
import { cycleNumberInSemester } from "@/src/lib/package-grades";

function nextDeadlineLine(deadlines: WeekDeadline[] | null) {
  const next = deadlines?.[0];
  if (!deadlines) return null;
  if (!next) return "No stage deadlines in the next two weeks.";
  const when = next.daysUntil <= 0 ? "today" : next.daysUntil === 1 ? "tomorrow" : next.dateLabel;
  return `${next.label} is due ${when}`;
}

export function ExecutiveHome({
  firstName,
  dashboard,
  now,
  projects
}: {
  firstName: string | null;
  dashboard: ExecutiveDashboard;
  now: Date;
  projects: ReactNode;
}) {
  const today = pacificDateKey(now);
  const show = dashboard.showDays?.find((day) => day.kind === "SHOW");
  const broadcast = show && (show.dateKey === today ? "Today’s show" : `Next show on ${show.dateLabel}`);
  return (
    <div className="space-y-8">
      <HomeHero firstName={firstName} now={now} actions={<ShowLinks />}>
        {show ? [broadcast, show.anchors.join(" and ") || "Anchors needed"].join(" · ") : nextDeadlineLine(dashboard.deadlines)}
        <p className="mt-1 text-sm">
          {dashboard.cycleNumber !== null && `Cycle ${cycleNumberInSemester(dashboard.cycleNumber)} · `}
          <a className="hover:underline" href="#home-needs">{dashboard.needs.length} awaiting your attention</a>
          {dashboard.overview?.behind ? ` · ${dashboard.overview.behind} behind schedule` : null}
        </p>
      </HomeHero>
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.86fr)_minmax(22rem,1fr)]">
        <ExecutiveReviewPanel rows={dashboard.reviewQueue} now={now} />
        <ExecutiveWeekPanel deadlines={dashboard.deadlines} events={dashboard.events} today={today} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <ExecutiveNeedsPanel className="scroll-mt-24" needs={dashboard.needs} failed={dashboard.failed} now={now} />
        <ExecutiveGradingPanel rows={dashboard.gradingQueue} gradersLoaded={dashboard.gradersLoaded} />
      </div>
      <ExecutiveOverviewPanel overview={dashboard.overview} />
      <ExecutiveShowsPanel rows={dashboard.showDays} />
      <div className="grid gap-4 sm:gap-5 lg:grid-cols-2">
        <ExecutiveLivestreamsPanel rows={dashboard.livestreams} />
        <ExecutiveActivityPanel entries={dashboard.activity} now={now} />
      </div>

      <section aria-labelledby="home-projects-heading" className="pt-2">
        {projects}
      </section>
    </div>
  );
}
