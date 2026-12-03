import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  rounds: [] as Record<string, unknown>[],
  created: [] as Record<string, unknown>[]
}));

vi.mock("@/src/lib/prisma", () => ({
  prisma: {
    applicationRound: {
      findMany: async ({ where }: { where: { status: unknown } }) =>
        db.rounds.filter((round) => (where.status === "DRAFT" ? round.status === "DRAFT" : round.status !== "DRAFT")),
      findUnique: async ({ where }: { where: { id: string } }) => db.rounds.find((round) => round.id === where.id) ?? null
    },
    application: {
      findMany: async () => [],
      findUnique: async () => null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        db.created.push(data);
        return { updatedAt: new Date() };
      }
    }
  }
}));

import { isTestStudentEmail } from "@/src/lib/test-student";
import type { ApplicationsViewer } from "@/src/server/applications/access";
import { getApplicantHome, saveDraft } from "@/src/server/applications/applicant";

const draft = {
  id: "r1",
  title: "Semester 2 Manager Application",
  positionLabel: "Manager",
  status: "DRAFT",
  opensAt: null,
  dueAt: new Date("2099-01-08T07:59:00Z"),
  releaseAt: null,
  config: { kind: "manager" }
};

const viewer = (patch: Partial<ApplicationsViewer>): ApplicationsViewer => ({
  userId: "u1",
  name: "Abby",
  email: "abby@example.edu",
  role: null,
  isReviewer: false,
  canManage: false,
  isTest: false,
  ...patch
});

describe("the hidden Test Student", () => {
  beforeEach(() => {
    db.rounds = [draft];
    db.created = [];
  });

  it("matches only its own address", () => {
    expect(isTestStudentEmail(" Test.Student@infocus.invalid ")).toBe(true);
    expect(isTestStudentEmail("abby@example.edu")).toBe(false);
    expect(isTestStudentEmail(null)).toBe(false);
  });

  it("sees hidden drafts as open, where a regular student sees nothing", async () => {
    expect(await getApplicantHome(viewer({}))).toEqual([]);
    const [round] = await getApplicantHome(viewer({ isTest: true }));
    expect(round).toMatchObject({ id: "r1", canEdit: true });
  });

  it("saves Mock applications, so they never count", async () => {
    await expect(saveDraft(viewer({}), "r1", { answers: {}, attested: false })).rejects.toThrow("NOT_FOUND");
    await saveDraft(viewer({ isTest: true }), "r1", { answers: {}, attested: false });
    expect(db.created[0]).toMatchObject({ userId: "u1", isMock: true });
  });
});
