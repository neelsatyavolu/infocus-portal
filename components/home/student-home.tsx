import Link from "next/link";
import { ArrowRight, BookOpen, CalendarDays } from "lucide-react";
import { HomeHero, heroOutline } from "@/components/home/home-hero";
import { buttonVariants } from "@/components/ui/button";
import { ActivityPanel } from "@/components/home/activity-panel";
import { FinalGradePanel } from "@/components/home/final-grade-panel";
import { GradePanel } from "@/components/home/grade-panel";
import { formatDueTagLabel, shortStageLabel } from "@/components/home/home-format";
import { MyPackagePanel } from "@/components/home/my-package-panel";
import { ThisWeekPanel } from "@/components/home/this-week-panel";
import { TurnInCountdown } from "@/components/home/turn-in-countdown";
import { homeStageSteps, stageAction } from "@/src/lib/home-stages";
import { cycleNumberInSemester } from "@/src/lib/package-grades";
import type { SemesterFinalGrade } from "@/src/lib/semester-grades";
import type { DashboardActivityEntry, DashboardUpNext, StudentDashboardSnapshot } from "@/src/server/dashboard-data";

export function StudentHome({
  now,
  firstName,
  upNext,
  activity,
  snapshot,
  peopleLine,
  finalGrade = null,
  turnInClosing = null
}: {
  now: Date;
  firstName: string | null;
  upNext: DashboardUpNext | null;
  activity: DashboardActivityEntry[];
  snapshot: StudentDashboardSnapshot | null;
  peopleLine: string | null;
  /** The semester's finalized grade (Grade Editor), while it is shown. */
  finalGrade?: SemesterFinalGrade | null;
  /** The semester's last turn-in day, while its close is under 36 hours away. */
  turnInClosing?: { dateKey: string; closesAt: Date } | null;
}) {
  const steps = upNext ? homeStageSteps(upNext.stages) : [];
  const current = steps.find((step) => step.tone === "current") ?? null;
  const currentDue = current ? formatDueTagLabel(current.dueDate, now) : null;
  const stage = current ? shortStageLabel(current.key) : null;
  return (
    <div className="space-y-8">
      <HomeHero
        firstName={firstName}
        now={now}
        actions={
          <>
            <Link href="/master-calendar" className={heroOutline}><CalendarDays aria-hidden />Calendar</Link>
            {current ? (
              <Link href={current.href as never} className={buttonVariants()}>Open {stage}<ArrowRight aria-hidden /></Link>
            ) : upNext ? (
              <Link href="/final-cut" className={buttonVariants()}>View Final Cut<ArrowRight aria-hidden /></Link>
            ) : (
              <Link href="/information" className={buttonVariants()}><BookOpen aria-hidden />Cycle guide</Link>
            )}
          </>
        }
      >
        {upNext ? (
          <>
            <p>{current ? `${stage} · ${stageAction(current.status) ?? currentDue ?? "Submit when ready"}` : "All stages submitted"}</p>
            <p>Cycle {cycleNumberInSemester(upNext.cycleNumber)} · {upNext.groupTopic?.trim() || "Untitled package"}</p>
          </>
        ) : "You aren’t on a package this cycle yet. Ask a producer to add you."}
      </HomeHero>
      {turnInClosing ? (
        <TurnInCountdown dateKey={turnInClosing.dateKey} closesAt={turnInClosing.closesAt.toISOString()} now={now.toISOString()} />
      ) : null}
      {finalGrade ? <FinalGradePanel grade={finalGrade} /> : null}
      {upNext ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <MyPackagePanel
            upNext={upNext}
            peopleLine={peopleLine}
            steps={steps}
            unreadFeedback={snapshot ? snapshot.unreadFeedback : null}
            extension={snapshot ? snapshot.extension : null}
            className="md:col-span-2"
          />
          <GradePanel snapshot={snapshot} />
          {/* As tall as its content: an empty week must not stretch beside a long activity list. */}
          <ThisWeekPanel snapshot={snapshot} className="h-auto self-start xl:col-start-3 xl:row-start-2" />
          <ActivityPanel activity={activity} className="md:col-span-2 xl:col-start-1 xl:row-start-2" />
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          <GradePanel snapshot={snapshot} />
          <ThisWeekPanel snapshot={snapshot} className="h-auto self-start" />
          <ActivityPanel activity={activity} className="md:col-span-2" />
        </div>
      )}
    </div>
  );
}
