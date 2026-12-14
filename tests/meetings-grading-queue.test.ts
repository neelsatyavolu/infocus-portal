import { describe, expect, it } from "vitest";
import { graderFinished, gradingProgress, stepInQueue } from "@/src/lib/meetings/grading-queue";

const members = ["abby", "otto"];

describe("graderFinished", () => {
  it("needs a score for every member", () => {
    const scores = [{ graderUserId: "sage", memberUserId: "abby" }];
    expect(graderFinished("sage", members, scores)).toBe(false);
    expect(graderFinished("sage", members, [...scores, { graderUserId: "sage", memberUserId: "otto" }])).toBe(true);
  });

  it("counts a legacy whole-group score as done", () => {
    expect(graderFinished("sage", members, [{ graderUserId: "sage", memberUserId: null }])).toBe(true);
  });

  it("ignores other graders' scores", () => {
    const scores = members.map((memberUserId) => ({ graderUserId: "rio", memberUserId }));
    expect(graderFinished("sage", members, scores)).toBe(false);
  });

  it("is never done with a package that has no members", () => {
    expect(graderFinished("sage", [], [])).toBe(false);
  });
});

describe("gradingProgress", () => {
  const all = (grader: string) => members.map((memberUserId) => ({ graderUserId: grader, memberUserId }));

  it("is pending until every required grader finished", () => {
    const progress = gradingProgress({ graderIds: ["sage", "rio"], memberIds: members, scores: all("sage"), viewerUserId: "sage" });
    expect(progress).toEqual({ done: 1, total: 2, pending: true, mineDone: true });
  });

  it("leaves the queue once everyone finished", () => {
    const scores = [...all("sage"), ...all("rio")];
    expect(gradingProgress({ graderIds: ["sage", "rio"], memberIds: members, scores, viewerUserId: "rio" }).pending).toBe(false);
  });

  it("with no required graders, is pending only while unscored", () => {
    expect(gradingProgress({ graderIds: [], memberIds: members, scores: [], viewerUserId: "sage" }).pending).toBe(true);
    expect(gradingProgress({ graderIds: [], memberIds: members, scores: all("sage"), viewerUserId: "sage" }).pending).toBe(false);
  });

  it("skips packages with no members", () => {
    expect(gradingProgress({ graderIds: ["sage"], memberIds: [], scores: [], viewerUserId: "sage" }).pending).toBe(false);
  });
});

describe("stepInQueue", () => {
  const queue = [
    { id: "c2-1", cycleNumber: 2, rowOrder: 1 },
    { id: "c1-3", cycleNumber: 1, rowOrder: 3 },
    { id: "c1-1", cycleNumber: 1, rowOrder: 1 }
  ];

  it("goes by cycle, then roster order", () => {
    expect(stepInQueue(queue, { cycleNumber: 1, rowOrder: 1 }, 1)?.id).toBe("c1-3");
    expect(stepInQueue(queue, { cycleNumber: 1, rowOrder: 3 }, 1)?.id).toBe("c2-1");
    expect(stepInQueue(queue, { cycleNumber: 2, rowOrder: 1 }, -1)?.id).toBe("c1-3");
  });

  it("works from a package that already left the queue", () => {
    expect(stepInQueue(queue, { cycleNumber: 1, rowOrder: 2 }, 1)?.id).toBe("c1-3");
    expect(stepInQueue(queue, { cycleNumber: 1, rowOrder: 2 }, -1)?.id).toBe("c1-1");
  });

  it("returns null past either end", () => {
    expect(stepInQueue(queue, { cycleNumber: 2, rowOrder: 1 }, 1)).toBeNull();
    expect(stepInQueue(queue, { cycleNumber: 1, rowOrder: 1 }, -1)).toBeNull();
  });
});
