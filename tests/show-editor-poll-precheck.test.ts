import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ connect: vi.fn(), query: vi.fn(), end: vi.fn() }));

vi.mock("pg", () => ({
  Client: class {
    connect = mocks.connect;
    query = mocks.query;
    end = mocks.end;
  }
}));
vi.mock("@/src/lib/prisma", () => ({ prisma: {} }));

import { AUTO_START_EVERY_MS } from "@/src/server/show-editor-notify";
import { answerIdleEditorPoll, IDLE_CLAIM_SQL, IDLE_HEARTBEAT_SQL, POLL_AUTO_START_EVERY_MS } from "@/src/lib/show-editor-poll-precheck";

const TOKEN = "device-token-0123456789";
const NOW = new Date("2026-12-27T20:00:00Z");
const env = { HYPERDRIVE: { connectionString: "postgres://hyperdrive" } };
const beat = { version: "v1", busy: false, health: { ok: true, problems: [] }, machine: { name: "Mac", kind: "dedicated" } };

const poll = (path: string, body: unknown = {}, headers: Record<string, string> = { authorization: `Bearer ${TOKEN}` }, method = "POST") =>
  new Request(`https://portal.test/api/service/show-editor/${path}`, { method, headers, ...(method === "POST" ? { body: JSON.stringify(body) } : {}) });

describe("answerIdleEditorPoll (Worker pre-check)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.query.mockResolvedValue({ rows: [] });
  });

  it("uses the auto-start check's own interval", () => {
    expect(POLL_AUTO_START_EVERY_MS).toBe(AUTO_START_EVERY_MS);
  });

  it("answers a claim when no edit is waiting, looking the machine up by its token's hash", async () => {
    mocks.query.mockResolvedValue({ rows: [{ "?column?": 1 }] });
    const response = await answerIdleEditorPoll(poll("claim"), env, NOW);
    expect(await response!.json()).toEqual({ data: { job: null } });
    expect(response!.headers.get("cache-control")).toBe("no-store, private");
    expect(mocks.query).toHaveBeenCalledWith(IDLE_CLAIM_SQL, [createHash("sha256").update(TOKEN).digest("hex"), false]);
    expect(mocks.end).toHaveBeenCalledOnce();
  });

  it("matches the legacy row only for the legacy secret", async () => {
    await answerIdleEditorPoll(poll("claim"), { ...env, SHOW_EDITOR_TOKEN: TOKEN }, NOW);
    await answerIdleEditorPoll(poll("claim"), { ...env, SHOW_EDITOR_TOKEN: "another-secret-value" }, NOW);
    expect(mocks.query.mock.calls.map((call) => call[1][1])).toEqual([true, false]);
  });

  it("answers an unchanged heartbeat with the saved settings", async () => {
    mocks.query.mockResolvedValue({ rows: [{ active: true, targetVersion: null, agentOrder: ["grok"] }] });
    const response = await answerIdleEditorPoll(poll("heartbeat", beat), { ...env, SHOW_EDITOR_TARGET_VERSION: "v9" }, NOW);
    expect(await response!.json()).toEqual({
      data: { active: true, cancelJobIds: [], targetVersion: "v9", credentials: [], settings: { agentOrder: ["grok"], targetVersion: "v9" }, commands: [] }
    });
    expect(mocks.query.mock.calls[0][0]).toBe(IDLE_HEARTBEAT_SQL);
  });

  it("leaves everything else to the route", async () => {
    expect(await answerIdleEditorPoll(poll("claim"), env, NOW)).toBeNull();
    expect(await answerIdleEditorPoll(poll("heartbeat", beat), env, NOW)).toBeNull();
    mocks.query.mockClear();
    const skipped = [
      poll("heartbeat", { ...beat, busy: true }),
      poll("heartbeat", { ...beat, commandAcks: [{ id: "c1", ok: true }] }),
      poll("heartbeat", { ...beat, credentialAcks: ["p1"] }),
      poll("heartbeat", { ...beat, version: 1 }),
      poll("claim", {}, {}),
      poll("claim", {}, { authorization: "Bearer short" }),
      poll("claim", {}, { authorization: `Bearer ${TOKEN}` }, "GET"),
      poll("log")
    ];
    for (const request of skipped) expect(await answerIdleEditorPoll(request, env, NOW)).toBeNull();
    expect(await answerIdleEditorPoll(poll("claim"), {}, NOW)).toBeNull();
    expect(mocks.query).not.toHaveBeenCalled();
  });

  it("falls back to the route when the database fails, with the body still unread", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.query.mockRejectedValue(new Error("down"));
    const request = poll("heartbeat", beat);
    expect(await answerIdleEditorPoll(request, env, NOW)).toBeNull();
    expect(await request.json()).toEqual(beat);
    expect(mocks.end).toHaveBeenCalledOnce();
  });
});
