import { beforeEach, describe, expect, it, vi } from "vitest";

type Call = { model: string; method: string; args: unknown; count: number };

const mocks = vi.hoisted(() => {
  const reads: Record<string, ReturnType<typeof vi.fn>> = {};
  const calls: Call[] = [];
  const prisma = new Proxy(
    {
      $transaction: vi.fn((ops: unknown[]) => Promise.resolve(ops))
    } as Record<string, unknown>,
    {
      get(target, model: string) {
        if (model in target) return target[model];
        return new Proxy(
          {},
          {
            get(_, method: string) {
              const key = `${model}.${method}`;
              if (method === "findMany" || method === "count") {
                reads[key] ??= vi.fn().mockResolvedValue(method === "count" ? 0 : []);
                return reads[key];
              }
              return (args: unknown) => {
                const call = { model, method, args, count: 1 };
                calls.push(call);
                return call;
              };
            }
          }
        );
      }
    }
  );
  return { prisma, reads, calls };
});

vi.mock("@/src/lib/prisma", () => ({ prisma: mocks.prisma }));
vi.mock("@/src/lib/platform-admin", () => ({
  normalizeEmail: (email?: string | null) => email?.trim().toLowerCase() ?? "",
  hardcodedPlatformRole: (email?: string | null) => (email === "superadmin@example.edu" ? "SUPER_ADMIN" : null)
}));

import { FullResetError, previewFullReset, resetAll } from "@/src/server/full-reset";

const NOW = new Date("2027-06-10T19:00:00Z");

function read(key: string) {
  const [model, method] = key.split(".");
  return (mocks.prisma as unknown as Record<string, Record<string, ReturnType<typeof vi.fn>>>)[model][method];
}

function transactionCalls() {
  const ops = (mocks.prisma.$transaction as ReturnType<typeof vi.fn>).mock.calls[0]?.[0] as Call[] | undefined;
  return ops ?? [];
}

function call(model: string, method: string) {
  return transactionCalls().filter((entry) => entry.model === model && entry.method === method);
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.calls.length = 0;
  read("packageCycle.findMany").mockResolvedValue([{ cycleNumber: 6, finalCutDate: new Date("2027-05-20T00:00:00Z") }]);
  read("platformRoleAssignment.findMany").mockResolvedValue([{ email: "EP@example.edu" }]);
  read("user.findMany").mockResolvedValue([
    { id: "admin", email: "superadmin@example.edu" },
    { id: "ep", email: "ep@example.edu" },
    { id: "abby", email: "abby@example.edu" },
    { id: "otto", email: "otto@example.edu" },
    { id: "sage", email: "sage@example.edu" }
  ]);
  read("application.findMany").mockResolvedValue([{ userId: "sage" }, { userId: "ep" }]);
  read("packageProgressRow.findMany").mockResolvedValue([
    {
      id: "queued",
      finalCutMediaItemId: "final_cut",
      extraWriters: ["Guest"],
      members: [
        { userId: "abby", user: { name: "Abby" } },
        { userId: "sage", user: { name: "Sage" } }
      ]
    }
  ]);
  read("applicationRound.findMany").mockResolvedValue([{ roughCutMediaItemId: "rough_cut" }, { roughCutMediaItemId: null }]);
});

describe("reset all", () => {
  it("waits while a cycle's Final Cut is still ahead, before touching anything", async () => {
    read("packageCycle.findMany").mockResolvedValue([{ cycleNumber: 6, finalCutDate: new Date("2027-06-20T00:00:00Z") }]);
    await expect(resetAll({ categories: ["members"], actorUserId: "admin", now: NOW })).rejects.toBeInstanceOf(FullResetError);
    expect(mocks.prisma.$transaction).not.toHaveBeenCalled();
  });

  it("keeps staff and open-round applicants, and deletes every other account", async () => {
    await resetAll({ categories: ["members"], actorUserId: "admin", now: NOW });
    const [deleteUsers] = call("user", "deleteMany");
    expect(deleteUsers.args).toEqual({ where: { id: { notIn: ["admin", "ep", "sage"] } } });
    expect(call("platformRoleAssignment", "deleteMany")[0].args).toEqual({ where: { role: "ASSOCIATE_PRODUCER" } });
  });

  it("copies leaving members onto a kept queue package's bylines before their accounts go", async () => {
    await resetAll({ categories: ["members"], actorUserId: "admin", now: NOW });
    const ops = transactionCalls();
    const byline = ops.findIndex((entry) => entry.model === "packageProgressRow" && entry.method === "update");
    const users = ops.findIndex((entry) => entry.model === "user" && entry.method === "deleteMany");
    expect(ops[byline].args).toEqual({ where: { id: "queued" }, data: { extraWriters: ["Abby", "Guest"] } });
    expect(byline).toBeLessThan(users);
  });

  it("picking members also clears grades", async () => {
    await resetAll({ categories: ["members"], actorUserId: "admin", now: NOW });
    expect(call("packageGrade", "deleteMany")).toHaveLength(1);
    expect(call("memberProducerNote", "deleteMany")).toHaveLength(1);
  });

  it("only runs the picked categories", async () => {
    await resetAll({ categories: ["applications"], actorUserId: "admin", now: NOW });
    expect(transactionCalls().map((entry) => `${entry.model}.${entry.method}`)).toEqual(["applicationRound.deleteMany"]);
    expect(call("applicationRound", "deleteMany")[0].args).toEqual({ where: { status: "CLOSED" } });
  });

  it("keeps unaired queue packages, their Final Cut and open rounds' rough cuts", async () => {
    await resetAll({ categories: ["packages"], actorUserId: "admin", now: NOW });
    expect(read("packageProgressRow.findMany").mock.calls[0][0].where).toEqual({
      queuedForAirAt: { not: null },
      OR: [{ queuedForShowDate: null }, { queuedForShowDate: { gte: expect.any(String) } }]
    });
    const [media] = call("mediaItem", "updateMany");
    expect(media.args).toMatchObject({ where: { deletedAt: null, id: { notIn: ["final_cut", "rough_cut"] } } });
    expect(call("packageProgressRow", "deleteMany")[0].args).toEqual({ where: { id: { notIn: ["queued"] } } });
    expect(call("packageProgressRow", "updateMany")[0].args).toMatchObject({ where: { id: { in: ["queued"] } }, data: { cycleNumber: 0 } });
    expect(call("user", "deleteMany")).toHaveLength(0);
  });

  it("keeps items checked out now and pending equipment requests", async () => {
    await resetAll({ categories: ["equipmentHistory"], actorUserId: "admin", now: NOW });
    expect(call("equipmentCheckout", "deleteMany")[0].args).toEqual({ where: { status: "RETURNED" } });
    expect(call("equipmentRequest", "deleteMany")[0].args).toEqual({ where: { status: { not: "PENDING" } } });
    expect(call("equipmentReservation", "deleteMany")[0].args).toEqual({ where: { status: { not: "PENDING" } } });
  });

  it("sums each category's counts", async () => {
    const counts = await resetAll({ categories: ["meetings", "activity"], actorUserId: "admin", now: NOW });
    expect(counts.meetings).toBe(2);
    expect(counts.activity).toBe(2);
    expect(counts.members).toBe(0);
  });

  it("previews what stays", async () => {
    read("user.count").mockResolvedValue(2);
    const preview = await previewFullReset("admin", NOW);
    expect(preview).toMatchObject({ staffKept: 2, applicantsKept: 1, queueKept: 1, blockedReason: null });
    expect(preview.counts.members).toBe(2);
    expect(read("user.count").mock.calls[0][0]).toEqual({ where: { id: { notIn: ["admin", "ep", "sage"] } } });
  });
});
