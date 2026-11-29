import type { Metadata } from "next";
import Link from "next/link";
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
import { TAB_LIST_CLASS, tabItemClass } from "@/components/kit/tab-styles";
import { CoverageMapView } from "./coverage-map";
import { LeanView } from "./lean-view";

export const metadata: Metadata = { title: "Coverage" };

const updatedFormat = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", month: "short", day: "numeric" });

/** Map for every producer; Political lean only for executive producers, the adviser and super admin. */
function CoverageTabs({ active }: { active: "map" | "lean" }) {
  return (
    <nav aria-label="Coverage views" className={TAB_LIST_CLASS}>
      <Link href="/coverage" aria-current={active === "map" ? "page" : undefined} className={tabItemClass(active === "map")}>
        Map
      </Link>
      <Link href="/coverage?tab=lean" aria-current={active === "lean" ? "page" : undefined} className={tabItemClass(active === "lean")}>
        Political lean
      </Link>
    </nav>
  );
}

async function LeanPage() {
  const run = await latestLeanRun();
  return (
    <div className="route-enter space-y-5">
      <PageHeader
        eyebrow="Coverage"
        title="Political lean"
        description="How InFocus's political stories and commentaries lean, rated the way AllSides rates news outlets, with the quotes behind every score."
      />
      <CoverageTabs active="lean" />
      <LeanView initialRun={run} />
    </div>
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
    <div className="route-enter space-y-5">
      <PageHeader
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
      {executive ? <CoverageTabs active="map" /> : null}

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
    </div>
  );
}
