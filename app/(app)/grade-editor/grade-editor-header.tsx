"use client";

import { ClipboardList, Send } from "lucide-react";
import { MetaLine } from "@/components/grades/meta-line";
import { PageHeader } from "@/components/page-header";
import { Spinner } from "@/components/kit/spinner";
import { CountBadge, SaveState, StatusTag, type SaveStateValue } from "@/components/kit/status-tag";
import { Button } from "@/components/ui/button";
import { useClassPolicy } from "@/components/class-policy-provider";
import type { CycleTab, TotalsRow, ViewMode } from "./grade-editor-types";
import { formatLongDate, formatPercent } from "./grade-editor-utils";
import { cn } from "@/src/lib/utils";
import { cycleNumberInSemester } from "@/src/lib/package-grades";
import { SemesterGradesButton } from "./semester-grades-dialog";
import { GradeStatsButton } from "./grade-stats-dialog";

/** The cycle's numbers for the context line. Null while another cycle is still loading. */
export type CycleStats = {
  reporterCount: number;
  /** Published, scored grades (exempt and ungraded left out, as the server counts them). */
  publishedCount: number;
  averageTotal: number | null;
  averagePercentage: number | null;
};

/**
 * The page title: the view's name, its state (save state, temporary edits), one line of context
 * (in a cycle: the Final Cut date, the published count and the average), and the actions: Missing
 * grades, plus Publish all (the one primary) in a
 * cycle. On phones both actions share one row (shorter Missing label, no Send icon).
 */
export function GradeEditorHeader({
  viewMode,
  cycleNumber,
  cycle,
  stats,
  totalsReporterCount,
  totalsLoading,
  saveState,
  dirtyCount,
  temporaryEdits,
  student,
  missingPeople,
  onOpenMissing,
  publishAllCount,
  publishingAll,
  publishAllDisabled,
  onPublishAll,
  statsSource
}: {
  viewMode: ViewMode;
  /** The cycle on screen (or loading), so the title follows the tab at once. */
  cycleNumber: number;
  cycle: CycleTab | null;
  stats: CycleStats | null;
  totalsReporterCount: number;
  /** The first totals are still loading (nothing to count yet). */
  totalsLoading: boolean;
  saveState: SaveStateValue;
  dirtyCount: number;
  temporaryEdits: number;
  student: { name: string | null; email: string | null } | null;
  missingPeople: number | null;
  onOpenMissing: () => void;
  publishAllCount: number;
  publishingAll: boolean;
  publishAllDisabled: boolean;
  onPublishAll: () => void;
  /** The class's totals, for Grade stats. */
  statsSource: { rows: readonly TotalsRow[]; cycles: readonly CycleTab[]; checkInPossible: number; loading: boolean };
}) {
  const grading = useClassPolicy().grading;
  const focus = cycle?.focus?.trim();

  const status =
    viewMode === "cycle" ? (
      <SaveState state={saveState} count={dirtyCount} savedLabel="All saved" errorLabel="Not saved" />
    ) : viewMode === "total" && temporaryEdits > 0 ? (
      <StatusTag tone="warning" title="Temporary: these change this page and the CSV only, and are gone after a reload">
        {`${temporaryEdits} edited`}
      </StatusTag>
    ) : null;

  const title =
    viewMode === "total" ? (
      "Total grade"
    ) : viewMode === "student" ? (
      "Student gradebook"
    ) : (
      <>
        Package Cycle {cycleNumberInSemester(cycleNumber)}
        {focus ? <span className="text-muted-foreground max-sm:hidden"> · {focus}</span> : null}
      </>
    );

  const description =
    viewMode === "total" ? (
      totalsLoading ? (
        <span className="block max-sm:min-h-[2lh]">Loading totals…</span>
      ) : (
        <MetaLine
          title={`Packages (final cuts, check-ins, livestream) ${grading.weights.packages}%, Participation ${grading.weights.participation}%, Portfolio ${grading.weights.portfolio}%. Only work that is due or graded counts, like the student gradebook.`}
          items={[
            `${totalsReporterCount} reporters`,
            `Packages ${grading.weights.packages}%`,
            `Participation ${grading.weights.participation}%`,
            `Portfolio ${grading.weights.portfolio}%`
          ]}
        />
      )
    ) : viewMode === "student" ? (
      student ? (
        <MetaLine
          items={[
            student.name?.trim() || student.email || "Unnamed user",
            ...(student.name?.trim() && student.email ? [student.email] : []),
            "the gradebook they see"
          ]}
        />
      ) : (
        "Pick a reporter from the list"
      )
    ) : (
      // Phones: the topic takes the first line here, and three lines are held while it loads.
      <span className={cn("block", !stats && "max-sm:min-h-[3lh]")}>
        {focus ? <span className="block truncate sm:hidden">{focus}</span> : null}
        <MetaLine
          items={[
            !cycle ? "Loading cycle…" : cycle.finalCutDate ? `Final Cut ${formatLongDate(cycle.finalCutDate)}` : "Final Cut date not set",
            ...(stats
              ? [
                  <span key="published" title="Published, scored grades out of every reporter (exempt and ungraded left out)">
                    {stats.publishedCount}/{stats.reporterCount} published
                  </span>,
                  <span key="average" title="Average of the published, scored grades in this cycle">
                    avg{" "}
                    {stats.averageTotal === null
                      ? "—"
                      : `${stats.averageTotal.toFixed(1)}/${grading.packages.finalCutPoints} (${formatPercent(stats.averagePercentage)})`}
                  </span>
                ]
              : [])
          ]}
        />
      </span>
    );

  return (
    <PageHeader
      size="compact"
      // Four actions need the width: under the title until the page is wide.
      className="max-2xl:[&>div:first-child]:basis-full"
      status={status}
      title={title}
      description={description}
      actions={
        <>
          <GradeStatsButton {...statsSource} />
          <SemesterGradesButton />
          <Button type="button" variant="outline" onClick={onOpenMissing}>
            <ClipboardList aria-hidden />
            {/* Phones, in a cycle: the short label (still read out in full), so both actions share one row. */}
            <span>
              Missing<span className={viewMode === "cycle" ? "max-sm:sr-only" : undefined}> grades</span>
            </span>
            {missingPeople ? (
              <CountBadge count={missingPeople} tone="warning" srLabel={`${missingPeople} ${missingPeople === 1 ? "person" : "people"}`} />
            ) : null}
          </Button>
          {viewMode === "cycle" ? (
            <Button
              type="button"
              onClick={onPublishAll}
              disabled={publishAllDisabled}
              title="Publish every scored, unpublished grade in this cycle (search and filters don't apply). Unsaved scores save first."
            >
              {publishingAll ? <Spinner /> : <Send aria-hidden className="max-sm:hidden" />}
              {publishingAll ? "Publishing…" : "Publish all"}
              {!publishingAll ? <CountBadge count={publishAllCount} tone="onBrand" srLabel={`${publishAllCount} to publish`} /> : null}
            </Button>
          ) : null}
        </>
      }
    />
  );
}
