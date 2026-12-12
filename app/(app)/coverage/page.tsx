import type { Metadata } from "next";
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { MapPinned } from "lucide-react";
import { EmptyState } from "@/components/kit/empty-state";
import { SegmentedControl } from "@/components/kit/segmented-control";
import { StatusTag } from "@/components/kit/status-tag";
import { PageHeader } from "@/components/page-header";
import { COVERAGE_GAP_MONTHS, buildCoverageMap, schoolYearLabel, type CoverageView } from "@/src/lib/coverage";
import { getCurrentAppUser } from "@/src/lib/current-app-user";
import { hasPlatformRole } from "@/src/lib/platform-admin";
import { lastCoverageTaggedAt, listCoverageStories } from "@/src/server/coverage";
import { latestLeanRun } from "@/src/server/coverage-lean";
import { HubTabs } from "@/components/hub-tabs";
import { CoverageMapView } from "./coverage-map";
import { LeanView } from "./lean-view";

export const metadata: Metadata = { title: "Coverage" };

const updatedFormat = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", month: "short", day: "numeric" });

/** Map for every producer; Political lean only for executive producers, the adviser and super admin. */
function CoverageLayout({ active, children }: { active: "map" | "lean" | null; children: ReactNode }) {
  return (
    <div className={active ? "route-enter grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-[11rem_minmax(0,1fr)] xl:gap-6" : "route-enter"}>
      {active && (
        <HubTabs tabs={[
          { href: "/coverage", label: "Map", active: active === "map" },
          { href: "/coverage?tab=lean", label: "Political lean", active: active === "lean" }
        ]} />
      )}
      <div className="min-w-0 space-y-6">{children}</div>
    </div>
  );
}

async function LeanPage() {
  const run = await latestLeanRun();
  return (
    <CoverageLayout active="lean">
      <PageHeader
        className="items-center py-6 md:px-8"
        eyebrow="Coverage"
        title="Political lean"
        description="How InFocus's political stories and commentaries lean, rated the way AllSides rates news outlets, with the quotes behind every score."
      />
      <LeanView initialRun={run} />
    </CoverageLayout>
  );
}

export default async function CoveragePage({ searchParams }: { searchParams: Promise<{ view?: string | string[]; tab?: string | string[] }> }) {
  const { platformRole } = await getCurrentAppUser();
  if (!hasPlatformRole(platformRole, "ASSOCIATE_PRODUCER")) redirect("/access-denied");
  const executive = hasPlatformRole(platformRole, "EXECUTIVE_PRODUCER");

  const { view: requested, tab } = await searchParams;
  if (tab === "lean" && executive) return <LeanPage />;
  const view: CoverageView = requested === "years" ? "years" : "year";
  const [stories, updatedAt] = await Promise.all([listCoverageStories(), lastCoverageTaggedAt()]);
  const map = buildCoverageMap(stories, view);
  const { totals } = map;
  const range = view === "year" ? schoolYearLabel(map.schoolYear) : "Every year";

  return (
    <CoverageLayout active={executive ? "map" : null}>
      <PageHeader
        className="items-center py-6 md:px-8"
        eyebrow="Coverage"
        status={totals.gaps > 0 ? <StatusTag tone="warning">{totals.gaps} gaps</StatusTag> : null}
        title="What InFocus has covered"
        description={
          stories.length ? (
            <>
              <span className="font-medium text-foreground">{range}</span>
              {` · ${totals.stories} ${totals.stories === 1 ? "story" : "stories"} across ${totals.covered} of ${totals.groups} groups`}
              {updatedAt ? ` · Updated ${updatedFormat.format(updatedAt)}` : ""}
            </>
          ) : (
            "Every package and infocusnews.tv story, filed by campus group, so you can see who hasn't been covered."
          )
        }
        actions={
          <SegmentedControl
            ariaLabel="Range"
            value={view}
            options={[
              { value: "year", label: "This year", href: "/coverage" },
              { value: "years", label: "All years", href: "/coverage?view=years" }
            ]}
          />
        }
      />

      {stories.length ? (
        <CoverageMapView map={map} gapMonths={COVERAGE_GAP_MONTHS} />
      ) : (
        <div className="rounded-md border border-border bg-card">
          <EmptyState
            size="page"
            icon={MapPinned}
            title="The map fills in tonight"
            description="A nightly sync reads every package and infocusnews.tv story and files each one by campus group."
            className="md:py-12"
          />
        </div>
      )}
    </CoverageLayout>
  );
}
