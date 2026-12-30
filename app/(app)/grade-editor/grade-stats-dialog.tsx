"use client";

import { useMemo, useState, type ReactNode } from "react";
import { BarChart3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useClassPolicy } from "@/components/class-policy-provider";
import { cycleNumberInSemester } from "@/src/lib/package-grades";
import type { CycleTab, TotalsRow } from "./grade-editor-types";
import { formatPercent, letterGrade } from "./grade-editor-utils";
import { classGradeStats, type ClassGradeStats, type StudentPercent } from "./grade-stats";

function Figure({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="space-y-0.5" title={hint}>
      <div className="text-[13px] text-muted-foreground">{label}</div>
      <div className="text-lg font-semibold">{value}</div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h3 className="text-[15px] font-semibold">{title}</h3>
      {children}
    </section>
  );
}

function Bar({ percent }: { percent: number | null }) {
  const width = percent === null ? 0 : Math.max(0, Math.min(100, percent));
  return (
    <div className="h-1.5 w-full rounded-full bg-selected" aria-hidden>
      <div className="h-full rounded-full bg-chart-1" style={{ width: `${width}%` }} />
    </div>
  );
}

function StudentList({ people, empty }: { people: StudentPercent[]; empty: string }) {
  if (people.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="space-y-1 text-sm">
      {people.map((person) => (
        <li key={person.userId} className="flex justify-between gap-3">
          <span className="truncate">{person.name}</span>
          <span className="shrink-0 font-mono-broadcast text-[13px] tabular-nums text-muted-foreground">
            {formatPercent(person.percent)} {letterGrade(person.percent)}
          </span>
        </li>
      ))}
    </ul>
  );
}

function StatsBody({ stats, finalCutPoints }: { stats: ClassGradeStats; finalCutPoints: number }) {
  const { total } = stats;
  return (
    <div className="max-h-[65vh] space-y-7 overflow-y-auto pr-1">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        <Figure label="Reporters" value={String(stats.reporterCount)} hint={`${total.count} with a grade so far`} />
        <Figure label="Class average" value={formatPercent(total.average)} />
        <Figure label="Median" value={formatPercent(total.median)} />
        <Figure label="Highest" value={formatPercent(total.high)} />
        <Figure label="Lowest" value={formatPercent(total.low)} />
      </div>

      <Section title="Letter grades">
        <div className="space-y-1.5">
          {stats.letters.map(({ letter, count }) => {
            const share = total.count ? (count / total.count) * 100 : 0;
            return (
              <div key={letter} className="grid grid-cols-[1.5rem_1fr_4.5rem] items-center gap-3 text-sm">
                <span className="font-medium">{letter}</span>
                <Bar percent={share} />
                <span className="text-right font-mono-broadcast text-[13px] tabular-nums text-muted-foreground">
                  {count} · {Math.round(share)}%
                </span>
              </div>
            );
          })}
        </div>
      </Section>

      <Section title="Category averages">
        <div className="space-y-1.5">
          {stats.categories.map((category) => (
            <div key={category.label} className="grid grid-cols-[7rem_1fr_6.5rem] items-center gap-3 text-sm">
              <span>{category.label}</span>
              <Bar percent={category.average} />
              <span className="text-right font-mono-broadcast text-[13px] tabular-nums text-muted-foreground" title={`${category.count} reporters graded`}>
                {formatPercent(category.average)}
              </span>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Final Cuts by cycle">
        {stats.cycles.length === 0 ? (
          <p className="text-sm text-muted-foreground">No cycles yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-left text-[13px] text-muted-foreground">
              <tr>
                <th className="py-1 font-medium">Cycle</th>
                <th className="py-1 text-right font-medium">Average</th>
                <th className="py-1 text-right font-medium">Scored</th>
                <th className="py-1 text-right font-medium">Missed</th>
              </tr>
            </thead>
            <tbody>
              {stats.cycles.map((cycle) => (
                <tr key={cycle.cycleNumber} className="border-t">
                  <td className="py-2">
                    {`Cycle ${cycleNumberInSemester(cycle.cycleNumber)}`}
                    {cycle.focus ? <span className="text-muted-foreground"> · {cycle.focus}</span> : null}
                  </td>
                  <td className="py-2 text-right font-mono-broadcast text-[13px] tabular-nums">
                    {cycle.averagePoints === null
                      ? "—"
                      : `${cycle.averagePoints.toFixed(1)}/${finalCutPoints} (${formatPercent(cycle.averagePercent)})`}
                  </td>
                  <td className="py-2 text-right font-mono-broadcast text-[13px] tabular-nums">{cycle.scoredCount}</td>
                  <td className="py-2 text-right font-mono-broadcast text-[13px] tabular-nums">{cycle.missedCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>

      <div className="grid gap-7 sm:grid-cols-2">
        <Section title="Below 70%">
          <StudentList people={stats.belowC} empty="Nobody is below 70%." />
        </Section>
        <Section title="Top grades">
          <StudentList people={stats.top} empty="No grades yet." />
        </Section>
      </div>
    </div>
  );
}

/**
 * Grade Editor → Grade stats: class-wide averages, spread, letter grades, category averages,
 * per-cycle Final Cut averages and who is below 70%. Uses the official totals (the Total grade
 * view's temporary edits are left out).
 */
export function GradeStatsButton({
  rows,
  cycles,
  checkInPossible,
  loading
}: {
  rows: readonly TotalsRow[];
  cycles: readonly CycleTab[];
  checkInPossible: number;
  loading: boolean;
}) {
  const [open, setOpen] = useState(false);
  const grading = useClassPolicy().grading;
  const stats = useMemo(
    () => (open ? classGradeStats(rows, cycles, checkInPossible, grading) : null),
    [open, rows, cycles, checkInPossible, grading]
  );

  return (
    <>
      <Button type="button" variant="outline" onClick={() => setOpen(true)} disabled={loading}>
        <BarChart3 aria-hidden />
        Grade stats
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Grade stats</DialogTitle>
            <DialogDescription>
              The whole class, from the grades in the Total grade view. Only work that is due or graded counts, and the portfolio counts as full marks until it is graded.
            </DialogDescription>
          </DialogHeader>
          {stats ? <StatsBody stats={stats} finalCutPoints={grading.packages.finalCutPoints} /> : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
