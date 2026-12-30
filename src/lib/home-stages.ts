import { CYCLE_STAGE_STATUS_LABELS } from "@/src/lib/package-stage-status";
import type { DashboardStage } from "@/src/server/dashboard-data";

export type HomeStageTone = "done" | "current" | "locked";

export type HomeStageStep = DashboardStage & {
  tone: HomeStageTone;
  href: string;
};

const STAGE_HREF: Record<DashboardStage["key"], string> = {
  proofOfContact: "/brainstorming",
  aRollBRoll: "/a-roll",
  initialCut: "/initial-cut",
  finalCut: "/final-cut"
};

/** A submitted Initial Cut still needs review before Final Cut opens. */
export function homeStageSteps(stages: DashboardStage[]): HomeStageStep[] {
  const finished = (stage: DashboardStage) => !stage.status ? stage.done :
    stage.status === "approved" || stage.status === "queued" ||
    (stage.key === "finalCut" && (stage.status === "submitted" || stage.done));
  const current = stages.find((stage) => stage.status !== "locked" && !finished(stage));
  return stages.map((stage) => ({
    ...stage,
    href: STAGE_HREF[stage.key],
    tone: finished(stage) ? "done" : stage === current ? "current" : "locked"
  }));
}

export function stageAction(status: DashboardStage["status"]) {
  switch (status) {
    case "stage-1-approved": return "Upload a revised cut";
    case "needs-revisions": return CYCLE_STAGE_STATUS_LABELS["needs-revisions"];
    case "submitted": return "Awaiting review";
    case "stage-2": return "Adviser review";
    case "stage-3": return "Executive review";
    default: return null;
  }
}

/** The word on a finished stage, the same one the My package pages use. */
export function stageDoneLabel(status: DashboardStage["status"]) {
  return status === "approved" || status === "queued" ? CYCLE_STAGE_STATUS_LABELS[status] : CYCLE_STAGE_STATUS_LABELS.submitted;
}
