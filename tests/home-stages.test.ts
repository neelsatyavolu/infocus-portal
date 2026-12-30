import { describe, expect, it } from "vitest";
import { homeStageSteps, stageAction, stageDoneLabel } from "@/src/lib/home-stages";
import type { DashboardStage } from "@/src/server/dashboard-data";

function stage(key: DashboardStage["key"], done: boolean): DashboardStage {
  return { key, label: key, done, dueDate: null };
}

describe("homeStageSteps", () => {
  it("marks done stages, the first open stage as current, and later ones as locked", () => {
    const steps = homeStageSteps([
      stage("proofOfContact", true),
      stage("aRollBRoll", true),
      stage("initialCut", false),
      stage("finalCut", false)
    ]);
    expect(steps.map((step) => step.tone)).toEqual(["done", "done", "current", "locked"]);
  });

  it("keeps submitted cuts in review until the next stage is open", () => {
    const steps = homeStageSteps([
      { ...stage("initialCut", true), status: "stage-3" },
      { ...stage("finalCut", false), status: "locked" }
    ]);
    expect(steps.map((step) => step.tone)).toEqual(["current", "locked"]);
    expect(homeStageSteps([{ ...stage("finalCut", false), status: "submitted" }])[0].tone).toBe("done");
  });

  it("links each stage to its cycle page", () => {
    const steps = homeStageSteps([
      stage("proofOfContact", false),
      stage("aRollBRoll", false),
      stage("initialCut", false),
      stage("finalCut", false)
    ]);
    expect(steps.map((step) => step.href)).toEqual(["/brainstorming", "/a-roll", "/initial-cut", "/final-cut"]);
  });

  it("has no current stage once everything is submitted", () => {
    const steps = homeStageSteps([stage("proofOfContact", true), stage("finalCut", true)]);
    expect(steps.some((step) => step.tone === "current")).toBe(false);
  });
});

describe("stage words on Home", () => {
  it("match the My package pages", () => {
    expect(stageDoneLabel("approved")).toBe("Approved");
    expect(stageDoneLabel("queued")).toBe("Queued");
    expect(stageDoneLabel("submitted")).toBe("Submitted");
    expect(stageDoneLabel(undefined)).toBe("Submitted");
    expect(stageAction("needs-revisions")).toBe("Needs revisions");
  });
});
