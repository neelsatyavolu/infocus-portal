"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, Lock } from "lucide-react";
import { toast } from "sonner";
import { Spinner } from "@/components/kit/spinner";
import { RevealValue } from "@/components/kit/motion";
import { cn } from "@/src/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { cycleNumberInSemester } from "@/src/lib/package-grades";
import type { SemesterGrades } from "@/src/lib/semester-grades";

type SemesterState = { term: 1 | 2; locked: boolean; saved: SemesterGrades | null };

const DATE_FORMAT = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "America/Los_Angeles" });

async function request(init?: RequestInit) {
  const response = await fetch("/api/grades/semester", { cache: "no-store", ...init });
  const payload = (await response.json().catch(() => ({}))) as { data?: SemesterState; error?: { message?: string } };
  if (!response.ok || !payload.data) {
    throw new Error(payload.error?.message ?? "Couldn't load the semester's grades.");
  }
  return payload.data;
}

function points(value: number | null, possible?: number | null) {
  if (value === null) return "—";
  return possible ? `${value}/${possible}` : String(value);
}

function SavedGradesTable({ saved }: { saved: SemesterGrades }) {
  return (
    <div className="max-h-[50vh] overflow-auto rounded-lg bg-well">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-well text-left text-[13px] text-muted-foreground">
          <tr>
            <th className="whitespace-nowrap px-3 py-2 font-medium">Student</th>
            <th className="whitespace-nowrap px-3 py-2 text-right font-medium">Final</th>
            {saved.cycles.map((cycle) => (
              <th key={cycle.cycleNumber} className="whitespace-nowrap px-3 py-2 text-right font-medium">{`Cycle ${cycleNumberInSemester(cycle.cycleNumber)}`}</th>
            ))}
            <th className="whitespace-nowrap px-3 py-2 text-right font-medium">Check-ins</th>
            <th className="whitespace-nowrap px-3 py-2 text-right font-medium">Participation</th>
          </tr>
        </thead>
        <tbody>
          {saved.students.map((student) => (
            <tr key={student.userId} className="border-t">
              <td className="whitespace-nowrap px-3 py-2">{student.name}</td>
              <td className="whitespace-nowrap px-3 py-2 text-right font-mono-broadcast text-[13px] tabular-nums">
                {student.percentage === null ? "—" : `${student.percentage.toFixed(1)}% ${student.letter ?? ""}`}
              </td>
              {saved.cycles.map((cycle, index) => (
                <td key={cycle.cycleNumber} className="whitespace-nowrap px-3 py-2 text-right font-mono-broadcast text-[13px] tabular-nums">{points(student.finalCutPoints[index] ?? null)}</td>
              ))}
              <td className="whitespace-nowrap px-3 py-2 text-right font-mono-broadcast text-[13px] tabular-nums">{points(student.checkInPoints, student.checkInPossible)}</td>
              <td className="whitespace-nowrap px-3 py-2 text-right font-mono-broadcast text-[13px] tabular-nums">{points(student.participationEarned, student.participationPossible)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function savedLine(saved: SemesterGrades) {
  if (saved.resetAt && saved.expiresAt) {
    return `Semester ${saved.term} was reset ${DATE_FORMAT.format(new Date(saved.resetAt))}. These saved grades are deleted ${DATE_FORMAT.format(new Date(saved.expiresAt))}.`;
  }
  return `Finalized ${DATE_FORMAT.format(new Date(saved.finalizedAt ?? saved.savedAt))}. Students see their final grade on their home page.`;
}

/**
 * Grade Editor → S1 grades: the Finalized switch (saves every student's final grade, counting the
 * portfolio as full marks, and locks every grade edit) and the saved grades, kept for a while
 * after the semester reset (semesterGradesExpiry), with a CSV download.
 */
export function SemesterGradesButton() {
  const [state, setState] = useState<SemesterState | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    request()
      .then(setState)
      .catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Couldn't load the semester's grades."));
  }, []);

  useEffect(load, [load]);

  async function setFinalized(finalized: boolean) {
    setBusy(true);
    try {
      const next = await request({
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ finalized })
      });
      setState(next);
      toast.success(finalized ? `S${next.term} grades finalized. Grade edits are locked.` : `S${next.term} grades unlocked.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't change it.");
    } finally {
      setBusy(false);
    }
  }

  const term = state?.term ?? 1;
  const saved = state?.saved ?? null;
  const resetSemester = saved?.resetAt ? saved.term : null;
  const label = resetSemester ? `S${resetSemester} grades` : `S${term} grades`;

  return (
    <>
      <Button type="button" variant="outline" onClick={() => setOpen(true)} disabled={!state} title={state?.locked ? "Finalized: grade edits are locked" : undefined}>
        {state?.locked ? <Lock aria-hidden /> : null}
        {label}
        {state?.locked ? <span className="sr-only">, finalized</span> : null}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>{label}</DialogTitle>
            <DialogDescription>
              Final grades count the portfolio as 100%. Schoology has the real portfolio score.
            </DialogDescription>
          </DialogHeader>
          <div className="min-w-0">
          {resetSemester ? null : (
            <label className="flex items-start justify-between gap-4 rounded-lg bg-well p-4">
              <span className="space-y-1">
                <span className="block text-sm font-medium">{`S${term} grades are finalized`}</span>
                <span className="block text-sm text-muted-foreground">
                  Saves every student&apos;s final grade, shows it on their home page and locks every grade edit. Turn off to change grades again.
                </span>
              </span>
              {busy ? <Spinner /> : <Switch checked={state?.locked ?? false} onCheckedChange={setFinalized} disabled={!state} aria-label={`S${term} grades are finalized`} />}
            </label>
          )}
          <RevealValue value={saved} className={cn("space-y-3", !resetSemester && "pt-5")}>
            {(saved) => (
              <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">{savedLine(saved)}</p>
                <a href="/api/grades/semester?format=csv" download className={buttonVariants({ variant: "outline", size: "sm" })}>
                  <Download aria-hidden />
                  Download CSV
                </a>
              </div>
              <SavedGradesTable saved={saved} />
              </>
            )}
          </RevealValue>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
