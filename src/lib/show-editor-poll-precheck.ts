import { createHash, timingSafeEqual } from "node:crypto";
import { Client } from "pg";
import { agentOrderOf, LEGACY_EDITOR_DEVICE_ID } from "@/src/lib/show-editor";
import { autoStartFallbackDue } from "@/src/lib/show-editor-escalation";
import { pacificDateKey } from "@/src/lib/meetings/schedule";

/**
 * Every linked editing machine sends a heartbeat each minute and asks for work about as often, and nearly every
 * one of those calls has nothing to do. The Worker answers those here with one query, before it loads Next.js.
 * Anything out of the ordinary (null below) goes to the routes, which stay the only place that does real work.
 */

export const CLAIM_PATH = "/api/service/show-editor/claim";
export const HEARTBEAT_PATH = "/api/service/show-editor/heartbeat";
/** runShowEditAutoStart looks at Drive this often (AUTO_START_EVERY_MS in show-editor-notify.ts; a test keeps them equal). */
export const POLL_AUTO_START_EVERY_MS = 5 * 60_000;

const BEARER = /^Bearer (\S{16,512})$/;

/** The calling machine: its device token's hash, or the legacy secret's fixed row (show-editor-auth.ts). */
const CALLER = `("tokenHash" = $1 OR ($2 AND "id" = '${LEGACY_EDITOR_DEVICE_ID}')) AND "revokedAt" IS NULL`;

/** A row only when the machine is linked and no edit is queued or running: a claim would hand out and requeue nothing. */
export const IDLE_CLAIM_SQL = `SELECT 1 FROM "ShowEditorDevice"
WHERE ${CALLER}
  AND NOT EXISTS (SELECT 1 FROM "ShowEditJob" WHERE "status" IN ('QUEUED', 'RUNNING'))
LIMIT 1`;

/**
 * recordHeartbeat's idle case in one statement: moves lastSeenAt and returns the reply's fields, only when the
 * heartbeat repeats what is stored and nothing waits for the machine (a takeover, a cancel, a sign-in, a command,
 * or the auto-start look at Drive). Otherwise it changes nothing and returns no row.
 */
export const IDLE_HEARTBEAT_SQL = `UPDATE "ShowEditorDevice" AS d SET "lastSeenAt" = $3::timestamp
FROM "ShowEditorSettings" AS s
WHERE s."id" = 'editor'
  AND (d."tokenHash" = $1 OR ($2 AND d."id" = '${LEGACY_EDITOR_DEVICE_ID}')) AND d."revokedAt" IS NULL
  AND d."busy" = false
  AND d."version" = $4
  AND d."health" = $5::jsonb
  AND ($6::text IS NULL OR d."publicKey" = $6)
  AND ($7::jsonb IS NULL OR d."backends" = $7::jsonb)
  AND ($8::jsonb IS NULL OR d."intros" = $8::jsonb)
  AND ($9::text IS NULL OR (d."kind" = $9 AND (d."id" = '${LEGACY_EDITOR_DEVICE_ID}' OR d."name" = $10)))
  AND (d."active" OR EXISTS (SELECT 1 FROM "ShowEditorDevice" WHERE "active" AND "revokedAt" IS NULL))
  AND NOT EXISTS (SELECT 1 FROM "ShowEditJob" WHERE "status" = 'RUNNING' AND "deviceId" = d."id" AND "cancelRequested")
  AND NOT EXISTS (SELECT 1 FROM "ShowEditorPairing" WHERE "ciphertext" IS NOT NULL)
  AND NOT EXISTS (SELECT 1 FROM "ShowEditorCommand" WHERE "deviceId" = d."id" AND "status" IN ('PENDING', 'SENT'))
  AND (s."lastAutoStartCheckAt" >= $11::timestamp OR NOT (COALESCE(s."autoStart", $12) OR $13))
RETURNING d."active", s."targetVersion", s."agentOrder"`;

export type EditorPollEnv = {
  HYPERDRIVE?: { connectionString: string };
  SHOW_EDITOR_TOKEN?: string;
  SHOW_EDITOR_AUTO_START?: string;
  SHOW_EDITOR_TARGET_VERSION?: string;
};

const sha256 = (text: string) => createHash("sha256").update(text).digest();
/** Prisma keeps UTC in columns without a time zone; Postgres ignores the Z when it reads one. */
const stamp = (at: Date) => at.toISOString();
const jsonOrNull = (value: unknown) => (value === undefined ? null : JSON.stringify(value));
const reply = (data: unknown) => Response.json({ data }, { headers: { "Cache-Control": "no-store, private" } });

/** $1 and $2 of both queries, or null without a well-formed token. */
function callerParams(request: Request, env: EditorPollEnv): [string, boolean] | null {
  const token = BEARER.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!token) return null;
  const hash = sha256(token);
  const legacy = env.SHOW_EDITOR_TOKEN?.trim();
  return [hash.toString("hex"), legacy ? timingSafeEqual(hash, sha256(legacy)) : false];
}

async function firstRow<T>(connectionString: string, sql: string, params: unknown[]): Promise<T | null> {
  const client = new Client({ connectionString });
  await client.connect();
  try {
    return ((await client.query(sql, params)).rows[0] as T | undefined) ?? null;
  } finally {
    await client.end();
  }
}

type Heartbeat = {
  version?: unknown; busy?: unknown; health?: unknown; publicKey?: unknown; backends?: unknown; intros?: unknown;
  machine?: { name?: unknown; kind?: unknown }; credentialAcks?: unknown[]; commandAcks?: unknown[];
};

/** $4–$10, or null when this heartbeat isn't an idle one. A field that isn't valid can't equal the stored, checked one. */
function heartbeatParams(body: Heartbeat | null): unknown[] | null {
  if (!body || body.busy !== false || typeof body.version !== "string" || !body.health) return null;
  if (body.credentialAcks?.length || body.commandAcks?.length) return null;
  const { publicKey, machine } = body;
  if (publicKey !== undefined && typeof publicKey !== "string") return null;
  if (machine !== undefined && (typeof machine?.name !== "string" || typeof machine.kind !== "string")) return null;
  return [
    body.version, JSON.stringify(body.health), publicKey ?? null, jsonOrNull(body.backends), jsonOrNull(body.intros),
    machine?.kind ?? null, machine?.name ?? null
  ];
}

async function idleClaim(connectionString: string, caller: [string, boolean]): Promise<Response | null> {
  return (await firstRow(connectionString, IDLE_CLAIM_SQL, caller)) ? reply({ job: null }) : null;
}

async function idleHeartbeat(request: Request, env: EditorPollEnv, connectionString: string, caller: [string, boolean], now: Date) {
  const body = heartbeatParams((await request.clone().json().catch(() => null)) as Heartbeat | null);
  if (!body) return null;
  const row = await firstRow<{ active: boolean; targetVersion: string | null; agentOrder: unknown }>(connectionString, IDLE_HEARTBEAT_SQL, [
    ...caller, stamp(now), ...body, stamp(new Date(now.getTime() - POLL_AUTO_START_EVERY_MS)),
    env.SHOW_EDITOR_AUTO_START === "1", autoStartFallbackDue(pacificDateKey(now), now)
  ]);
  if (!row) return null;
  const targetVersion = row.targetVersion ?? (env.SHOW_EDITOR_TARGET_VERSION?.trim() || null);
  return reply({
    active: row.active, cancelJobIds: [], targetVersion, credentials: [],
    settings: { agentOrder: agentOrderOf(row.agentOrder), targetVersion }, commands: []
  });
}

/** The answer to an editing machine's poll when there is nothing to do, or null when the route must handle it. */
export async function answerIdleEditorPoll(request: Request, env: EditorPollEnv, now = new Date()): Promise<Response | null> {
  if (request.method !== "POST" || !env.HYPERDRIVE) return null;
  const { pathname } = new URL(request.url);
  if (pathname !== CLAIM_PATH && pathname !== HEARTBEAT_PATH) return null;
  const caller = callerParams(request, env);
  if (!caller) return null;
  const { connectionString } = env.HYPERDRIVE;
  try {
    return pathname === CLAIM_PATH
      ? await idleClaim(connectionString, caller)
      : await idleHeartbeat(request, env, connectionString, caller, now);
  } catch (error) {
    console.error("portal: editor poll pre-check failed; using the route", error);
    return null;
  }
}
