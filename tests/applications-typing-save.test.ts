import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  application: null as Record<string, unknown> | null,
  created: [] as Record<string, unknown>[],
  raw: [] as { sql: string; values: unknown[] }[]
}));

vi.mock("@/src/lib/prisma", () => ({
  prisma: {
    applicationRound: {
      findUnique: async () => ({ id: "r1", status: "PUBLISHED", opensAt: null, dueAt: new Date("2099-01-08T07:59:00Z"), releaseAt: null, config: {} })
    },
    application: {
      findUnique: async ({ omit }: { omit?: { typingLog?: boolean } }) => {
        if (!omit?.typingLog) throw new Error("The applicant side must not load the typing log");
        return db.application;
      },
      create: async ({ data }: { data: Record<string, unknown> }) => {
        db.created.push(data);
        return { updatedAt: new Date() };
      },
      updateMany: async () => ({ count: 1 })
    },
    $executeRaw: async (sql: TemplateStringsArray, ...values: unknown[]) => {
      db.raw.push({ sql: sql.join("?"), values });
      return 1;
    }
  }
}));

import type { ApplicationsViewer } from "@/src/server/applications/access";
import { getMyApplication, saveDraft } from "@/src/server/applications/applicant";
import type { TypingBatch } from "@/src/lib/applications/typing-log";

const viewer: ApplicationsViewer = { userId: "u1", name: "Abby", email: "abby@example.edu", role: null, isReviewer: false, canManage: false, isTest: false };
const typing: TypingBatch = { session: "session-one", from: 3, start: 1, events: [[5, 0, "t", 1, 0, 1]] };
const draft = { id: "a1", roundId: "r1", userId: "u1", status: "DRAFT", answers: {}, attested: false, submittedAt: null, version: 0, updatedAt: new Date(), extensionUntil: null };

describe("saving the typing log with a draft", () => {
  beforeEach(() => {
    db.application = null;
    db.created = [];
    db.raw = [];
  });

  it("starts the log with a new application", async () => {
    await saveDraft(viewer, "r1", { answers: {}, attested: false, typing });
    expect(db.created[0]).toMatchObject({ typingLog: { "session-one.3": typing } });
    expect(db.raw).toEqual([]);
  });

  it("merges into an existing draft only", async () => {
    db.application = draft;
    await saveDraft(viewer, "r1", { answers: {}, attested: false, typing });
    expect(db.raw).toHaveLength(1);
    expect(db.raw[0]!.sql).toContain("\"status\" = 'DRAFT'");
    expect(JSON.parse(db.raw[0]!.values[0] as string)).toEqual({ "session-one.3": typing });
    await saveDraft(viewer, "r1", { answers: {}, attested: false });
    expect(db.raw).toHaveLength(1);
  });

  it("never sends the log back to the applicant", async () => {
    db.application = draft;
    expect(JSON.stringify(await getMyApplication(viewer, "r1"))).not.toContain("typing");
  });
});
