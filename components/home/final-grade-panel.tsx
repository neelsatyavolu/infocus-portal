"use client";

import { useState, useSyncExternalStore } from "react";
import { Panel } from "@/components/kit/panel";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { SemesterFinalGrade } from "@/src/lib/semester-grades";

const DISCLAIMER = "This assumes you received 100% on your portfolio. Grades on Schoology may differ.";

function gradeText(grade: SemesterFinalGrade) {
  return grade.percentage === null ? "No grade" : `${grade.percentage.toFixed(1)}%`;
}

/** The popup shows once per finalized semester on this browser. */
function seenKey(grade: SemesterFinalGrade) {
  return `infocus:final-grade-seen:S${grade.term}:${grade.finalizedAt ?? grade.expiresAt ?? ""}`;
}

function subscribeNever() {
  return () => {};
}

function readSeen(key: string) {
  try {
    return window.localStorage.getItem(key) !== null;
  } catch {
    return false;
  }
}

/**
 * Student Home: the semester's final grade once executives finalize it (Grade Editor), kept
 * after the semester reset until the saved grades expire (semester 1's until January 1). The first time a student sees it, a popup says so.
 */
export function FinalGradePanel({ grade }: { grade: SemesterFinalGrade }) {
  const key = seenKey(grade);
  // The server renders it as seen, so the popup only opens in the browser.
  const seen = useSyncExternalStore(subscribeNever, () => readSeen(key), () => true);
  const [dismissed, setDismissed] = useState(false);
  const open = !seen && !dismissed;

  function dismiss() {
    setDismissed(true);
    try {
      window.localStorage.setItem(key, "1");
    } catch {
      // Private mode: the popup may show again next visit.
    }
  }

  return (
    <>
      <Panel id="home-final-grade" title={`Semester ${grade.term} final grade`} titleAs="h2" bodyClassName="flex flex-col gap-2">
        <p className="flex items-baseline gap-3">
          <span className="text-4xl font-semibold leading-none tracking-tight text-foreground">{grade.letter ?? "—"}</span>
          <span className="text-sm text-muted-foreground tabular-nums">{gradeText(grade)} · finalized</span>
        </p>
        <p className="text-sm text-muted-foreground">{DISCLAIMER}</p>
      </Panel>
      <Dialog open={open} onOpenChange={(next) => (next ? undefined : dismiss())}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{`Semester ${grade.term} grades have been finalized`}</DialogTitle>
            <DialogDescription>{DISCLAIMER}</DialogDescription>
          </DialogHeader>
          <p className="flex items-baseline gap-3">
            <span className="text-5xl font-semibold leading-none tracking-tight text-foreground">{grade.letter ?? "—"}</span>
            <span className="text-base text-muted-foreground tabular-nums">{gradeText(grade)}</span>
          </p>
          <DialogFooter>
            <Button type="button" onClick={dismiss}>
              Got it
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
