import { describe, expect, it } from "vitest";
import { roundVoters, scopeViewerToRound } from "@/src/lib/applications/round-reviewers";

const exec = { userId: "ep-old", role: "EXECUTIVE_PRODUCER" as const, isReviewer: true, canManage: true };

describe("scopeViewerToRound", () => {
  it("keeps full rights for an exec who was there when the round was created", () => {
    expect(scopeViewerToRound(exec, ["ep-old"])).toMatchObject({ isReviewer: true, canManage: true });
  });

  it("hides the round from an exec added after it was created", () => {
    const newExec = { ...exec, userId: "ep-new" };
    expect(scopeViewerToRound(newExec, ["ep-old"])).toMatchObject({ isReviewer: false, canManage: false });
  });

  it("lets the adviser view every round but never manage", () => {
    const adviser = { userId: "adviser", role: "ADVISER" as const, isReviewer: true, canManage: false };
    expect(scopeViewerToRound(adviser, ["ep-old"])).toMatchObject({ isReviewer: true, canManage: false });
  });

  it("never grants rights a viewer didn't already have", () => {
    const student = { userId: "ep-old", role: null, isReviewer: false, canManage: false };
    expect(scopeViewerToRound(student, ["ep-old"])).toMatchObject({ isReviewer: false, canManage: false });
  });

  it("does not change the viewer it was given", () => {
    const newExec = { ...exec, userId: "ep-new" };
    scopeViewerToRound(newExec, ["ep-old"]);
    expect(newExec.isReviewer).toBe(true);
  });
});

describe("roundVoters", () => {
  it("counts only today's voters who were execs at creation", () => {
    const voters = [{ id: "ep-old" }, { id: "ep-new" }, { id: "ep-gone" }];
    expect(roundVoters(voters, ["ep-old", "ep-left"])).toEqual([{ id: "ep-old" }]);
  });
});
