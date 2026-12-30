"use client";

import type { ReactNode } from "react";
import { MessageSquare } from "lucide-react";
import type { TotalsAdjustments } from "@/src/lib/grade-editor-csv";
import { IconButton } from "@/components/kit/icon-button";
import { StatusTag } from "@/components/kit/status-tag";
import { Skeleton } from "@/components/kit/skeleton";
import { cn } from "@/src/lib/utils";
import { livestreamMaxPoints } from "@/src/lib/livestream";
import { useClassPolicy } from "@/components/class-policy-provider";
import {
  PARTICIPATION_HINT,
  type CycleTab,
  type TotalsRow
} from "./grade-editor-types";
import { letterGrade, personLabel, type TotalsSummary } from "./grade-editor-utils";
import {
  CELL,
  columnCount,
  GROUP_START,
  GradeTableHead,
  LetterGradeTag,
  NUM_CELL,
  PercentReadout,
  PointsReadout,
  REPORTER_INSET,
  ReporterCell,
  SECOND_PINNED,
  SECOND_PINNED_HEAD,
  TABLE_CLASS,
  TableEmpty,
  tableMinWidth,
  type HeaderGroup
} from "./grade-editor-table";
import { PortfolioCell, portfolioColumn, usePortfolioGrades, type PortfolioEntry } from "./portfolio-column";
import { CheckInsTotalField, CycleTotalField, ExtraField, LivestreamField } from "./totals-fields";
import { cycleNumberInSemester } from "@/src/lib/package-grades";
import { GradedCyclesPicker } from "./graded-cycles-picker";

function totalsGroups(
  cycles: CycleTab[],
  livestreamMax: number,
  finalCutMax: number,
  portfolioMax: number
): HeaderGroup[] {
  return [
    { label: "", columns: [{ label: "Reporter" }] },
    {
      label: "Total grade",
      className: SECOND_PINNED_HEAD,
      columns: [{ label: "Grade", width: 120, className: SECOND_PINNED_HEAD }]
    },
    {
      label: "Packages",
      hint: `/${finalCutMax} each`,
      columns: [
        ...cycles.map((cycle, index) => ({ label: `Cycle ${cycleNumberInSemester(cycle.cycleNumber)}`, width: index === 0 ? 72 : 64, align: "right" as const })),
        { label: "Subtotal", width: 80, align: "right" as const }
      ]
    },
    {
      label: "Semester credits",
      columns: [
        { label: "Check-ins", width: 104, align: "right" as const },
        { label: "Livestream", sub: `/${livestreamMax}`, width: 120, align: "right" as const },
        { label: "Participation", title: "Graded days in weeks that have ended", width: 100, align: "right" as const },
        portfolioColumn(portfolioMax),
        { label: "Extra", title: "Earned / possible", width: 112, align: "right" as const }
      ]
    },
    { label: "", columns: [{ label: "Notes", width: 68, align: "center" as const }] }
  ];
}

export type TotalsRowHandlers = {
  onOpenStudent: (userId: string) => void;
  onUpdateAdjustment: (userId: string, patch: Partial<TotalsAdjustments>) => void;
  /** Saves the typed livestream score to the student's real grade. */
  onSaveLivestream: (userId: string) => void;
  onOpenNotes: (userId: string) => void;
  /** Executive picks of an associate producer's graded cycles (stored numbers; [] = automatic). */
  onSaveGradedCycles: (userId: string, cycleNumbers: number[]) => Promise<void>;
};

export type TotalsRowView = {
  row: TotalsRow;
  adjustments: TotalsAdjustments;
  summary: TotalsSummary;
  /** Temporary edits differ from what was loaded. */
  edited: boolean;
};

function SkeletonRows({ columns, count = 8 }: { columns: number; count?: number }) {
  return (
    <>
      {Array.from({ length: count }, (_, row) => (
        <tr key={row} aria-hidden>
          <td className={cn("h-12", REPORTER_INSET)}>
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="mt-1.5 h-2.5 w-16" />
          </td>
          {Array.from({ length: columns - 1 }, (_, cell) => (
            <td key={cell} className={CELL}>
              <Skeleton className={cn("ml-auto h-3.5", cell % 2 ? "w-1/2" : "w-3/4")} />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

/** The Total grade table (lg and up). Total grade sits second, so it's visible without scrolling. */
export function TotalsGradesTable({
  views,
  cycles,
  handlers,
  loading,
  empty,
  onPortfolioSaved
}: {
  views: TotalsRowView[];
  cycles: CycleTab[];
  handlers: TotalsRowHandlers;
  loading: boolean;
  empty: ReactNode;
  /** After a Portfolio score saves (reload totals so Final and the grade follow it). */
  onPortfolioSaved?: () => void;
}) {
  const policy = useClassPolicy();
  const groups = totalsGroups(cycles, livestreamMaxPoints(policy), policy.grading.packages.finalCutPoints, policy.grading.portfolioPoints);
  const portfolio = usePortfolioGrades();
  const savePortfolio = async (userId: string, points: number | null) => {
    await portfolio.save(userId, points);
    onPortfolioSaved?.();
  };
  const showEmpty = !loading && views.length === 0;
  return (
    <>
      <table className={TABLE_CLASS} style={{ minWidth: tableMinWidth(groups) }}>
        <caption className="sr-only">Total grades</caption>
        <GradeTableHead groups={groups} />
        <tbody aria-busy={loading || undefined}>
          {loading && views.length === 0 ? (
            <SkeletonRows columns={columnCount(groups)} />
          ) : (
            views.map((view) => (
              <TotalsGradeRow
                key={view.row.userId}
                view={view}
                cycles={cycles}
                handlers={handlers}
                portfolio={portfolio.byUserId.get(view.row.userId)}
                onSavePortfolio={(points) => savePortfolio(view.row.userId, points)}
              />
            ))
          )}
        </tbody>
      </table>
      {showEmpty ? <TableEmpty>{empty}</TableEmpty> : null}
    </>
  );
}

function TotalsGradeRow({
  view,
  cycles,
  handlers,
  portfolio,
  onSavePortfolio
}: {
  view: TotalsRowView;
  cycles: CycleTab[];
  handlers: TotalsRowHandlers;
  portfolio: PortfolioEntry | undefined;
  onSavePortfolio: (points: number | null) => Promise<void>;
}) {
  const { row, adjustments, summary, edited } = view;
  const update = (patch: Partial<TotalsAdjustments>) => handlers.onUpdateAdjustment(row.userId, patch);
  const hasNotes = Boolean(row.notes.trim());

  return (
    <tr>
      <ReporterCell
        name={personLabel(row)}
        email={row.email}
        onOpen={() => handlers.onOpenStudent(row.userId)}
        nameAside={
          row.associate ? (
            <GradedCyclesPicker
              name={personLabel(row)}
              cycles={cycles}
              gradedCycles={row.gradedCycles}
              onSave={(cycleNumbers) => handlers.onSaveGradedCycles(row.userId, cycleNumbers)}
            />
          ) : null
        }
      >
        {edited ? (
          <StatusTag tone="warning" size="sm" title="Temporary: changes this page and the CSV only">
            Edited
          </StatusTag>
        ) : null}
      </ReporterCell>
      <td className={cn(CELL, GROUP_START, SECOND_PINNED)}>
        <span className="flex items-center gap-2">
          <LetterGradeTag percent={summary.totalPct} letter={summary.totalPct === null ? null : letterGrade(summary.totalPct)} />
          <PercentReadout percent={summary.totalPct} />
        </span>
      </td>
      {row.cycleTotals.map((entry, entryIdx) => (
        <td key={entry.cycleNumber} className={cn(CELL, entryIdx === 0 && GROUP_START)}>
          <span
            className={cn("flex justify-end", entry.counted === false && "opacity-40")}
            title={entry.counted === false ? "Not one of this associate's graded cycles" : undefined}
          >
            <CycleTotalField row={row} entry={entry} adjustments={adjustments} update={update} />
          </span>
        </td>
      ))}
      <td className={NUM_CELL}>
        <PointsReadout
          stacked
          earned={summary.packages.possible > 0 ? summary.packages.earned : null}
          possible={summary.packages.possible > 0 ? summary.packages.possible : null}
        />
      </td>
      <td className={cn(NUM_CELL, GROUP_START)}>
        <CheckInsTotalField row={row} adjustments={adjustments} checkInMax={summary.checkInMax} update={update} />
      </td>
      <td className={NUM_CELL}>
        <LivestreamField row={row} adjustments={adjustments} update={update} onSave={() => handlers.onSaveLivestream(row.userId)} />
      </td>
      <td className={NUM_CELL}>
        <PointsReadout stacked earned={row.participationEarned} possible={row.participationPossible} title={PARTICIPATION_HINT} />
      </td>
      <td className={NUM_CELL}>
        <PortfolioCell name={personLabel(row)} entry={portfolio} onSave={onSavePortfolio} />
      </td>
      <td className={NUM_CELL}>
        <ExtraField row={row} adjustments={adjustments} update={update} />
      </td>
      <td className={cn(CELL, GROUP_START, "text-center")}>
        <IconButton
          label={`${hasNotes ? "View" : "Add"} notes for ${row.name ?? "student"}`}
          icon={MessageSquare}
          size="sm"
          variant="outline"
          active={hasNotes}
          onClick={() => handlers.onOpenNotes(row.userId)}
        />
      </td>
    </tr>
  );
}
