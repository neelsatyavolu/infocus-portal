import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { z } from "zod";

/**
 * Pangram's AI detector through the dashboard login (the same calls www.pangram.com makes), not
 * their paid API: scans spend the account's dashboard credits (1 per 100 words). Unofficial, so a
 * change on Pangram's side can break it; errors say so plainly. Flow: GET get-csrf → POST login →
 * GET get-csrf again (the session rotates) → POST classify (202 + task_id) → POST status until done.
 */

const PANGRAM_API = "https://web.pangram.com";
const PANGRAM_SITE = "https://www.pangram.com";
const REQUEST_TIMEOUT_MS = 15_000;

export const pangramLoginSchema = z.object({
  email: z.string().trim().email().max(200),
  password: z.string().min(1).max(200)
});
export type PangramLogin = z.infer<typeof pangramLoginSchema>;

// ---- Stored login (ProgramSetting.pangramLoginCipher) --------------------------------------------

const CIPHER_VERSION = "v1";
const AAD = Buffer.from(`pangram-login.${CIPHER_VERSION}`, "utf8");

function cipherKey(secret: string) {
  return createHash("sha256").update(`pangram-login-key.${CIPHER_VERSION}.${secret}`).digest();
}

export function encryptPangramLogin(login: PangramLogin, secret: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", cipherKey(secret), iv);
  cipher.setAAD(AAD);
  const data = Buffer.concat([cipher.update(JSON.stringify(login), "utf8"), cipher.final()]);
  return [CIPHER_VERSION, iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), data.toString("base64url")].join(".");
}

export function decryptPangramLogin(payload: string, secret: string): PangramLogin | null {
  const [version, ivPart, tagPart, dataPart] = payload.split(".");
  if (version !== CIPHER_VERSION || !ivPart || !tagPart || !dataPart) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", cipherKey(secret), Buffer.from(ivPart, "base64url"));
    decipher.setAAD(AAD);
    decipher.setAuthTag(Buffer.from(tagPart, "base64url"));
    const plain = Buffer.concat([decipher.update(Buffer.from(dataPart, "base64url")), decipher.final()]).toString("utf8");
    const parsed = pangramLoginSchema.safeParse(JSON.parse(plain));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

// ---- Dashboard session --------------------------------------------------------------------------

export class PangramError extends Error {}

type Session = { cookies: Map<string, string>; csrf: string };

async function request(session: Pick<Session, "cookies"> & { csrf?: string }, path: string, body?: unknown) {
  const headers: Record<string, string> = {
    Origin: PANGRAM_SITE,
    Referer: `${PANGRAM_SITE}/dashboard`,
    Accept: "application/json"
  };
  if (session.cookies.size) headers.Cookie = [...session.cookies].map(([name, value]) => `${name}=${value}`).join("; ");
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (session.csrf) headers["X-CSRFToken"] = session.csrf;
  let response: Response;
  try {
    response = await fetch(`${PANGRAM_API}${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      redirect: "manual",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });
  } catch {
    throw new PangramError("Pangram didn't answer. Try again in a minute.");
  }
  for (const cookie of response.headers.getSetCookie()) {
    const pair = cookie.split(";")[0] ?? "";
    const split = pair.indexOf("=");
    if (split > 0) session.cookies.set(pair.slice(0, split).trim(), pair.slice(split + 1).trim());
  }
  const data: unknown = await response.json().catch(() => null);
  return { status: response.status, data: (data ?? {}) as Record<string, unknown> };
}

async function csrfToken(session: Pick<Session, "cookies">) {
  const { status, data } = await request(session, "/api/accounts/get-csrf/");
  const token = typeof data.csrfToken === "string" ? data.csrfToken : "";
  if (status !== 200 || !token) throw new PangramError("Pangram's sign-in page changed; the AI-writing check needs an update.");
  return token;
}

/** Signs in to the Pangram dashboard. Throws PangramError with a reviewer-facing message. */
export async function pangramSignIn(login: PangramLogin): Promise<Session> {
  const cookies = new Map<string, string>();
  const first = await csrfToken({ cookies });
  const { status } = await request({ cookies, csrf: first }, "/api/login/", { email: login.email, password: login.password });
  if (status === 400 || status === 401 || status === 403) throw new PangramError("Pangram turned down the saved login. Check the email and password.");
  if (status !== 200) throw new PangramError(`Pangram sign-in failed (HTTP ${status}).`);
  return { cookies, csrf: await csrfToken({ cookies }) };
}

/** Starts a scan; returns Pangram's task id. Spends 1 credit per 100 words. */
export async function pangramSubmit(session: Session, text: string) {
  const { status, data } = await request(session, "/api/classify-text-sliding-window/", {
    text,
    logging: true,
    include_plagiarism: false,
    orchestrate_plagiarism: true,
    // Keep applicants' writing out of Pangram's shared repository.
    insert_to_repository: false
  });
  const taskId = typeof data.task_id === "string" ? data.task_id : "";
  if (status === 402 || /credit/i.test(String(data.error ?? data.message ?? ""))) throw new PangramError("The Pangram account is out of credits.");
  if (status !== 202 && status !== 200) throw new PangramError(String(data.error ?? data.detail ?? `Pangram scan failed (HTTP ${status}).`).slice(0, 300));
  if (!taskId) throw new PangramError("Pangram didn't return a scan id.");
  return taskId;
}

export type PangramScore = { fractionAi: number; fractionAiAssisted: number; fractionHuman: number; headline: string };

const overallSchema = z.object({
  fraction_ai: z.number(),
  fraction_ai_assisted: z.number().optional(),
  fraction_human: z.number(),
  headline: z.string().optional(),
  prediction_short: z.string().optional()
});

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** Pangram's finished result → the fields we keep. Null if the shape isn't what we expect. */
export function parsePangramResult(result: unknown): PangramScore | null {
  const root = (result ?? {}) as { response?: { overall?: unknown }; prediction?: unknown };
  const overall = overallSchema.safeParse(root.response?.overall);
  if (!overall.success) return null;
  const value = overall.data;
  return {
    fractionAi: clamp(value.fraction_ai),
    fractionAiAssisted: clamp(value.fraction_ai_assisted ?? 0),
    fractionHuman: clamp(value.fraction_human),
    headline: (value.headline || value.prediction_short || (typeof root.prediction === "string" ? root.prediction : "") || "Checked").slice(0, 120)
  };
}

/** One status check. Null while Pangram is still working. */
export async function pangramPoll(session: Session, taskId: string): Promise<PangramScore | null> {
  const { status, data } = await request(session, "/api/classify-text-sliding-window/status/", { task_ids: [taskId] });
  if (status !== 200) throw new PangramError(`Pangram status check failed (HTTP ${status}).`);
  const tasks = Array.isArray(data.tasks) ? (data.tasks as { task_id?: string; status?: string; result?: unknown; error?: string }[]) : [];
  const task = tasks.find((item) => item.task_id === taskId);
  if (!task || task.status === "not_found") throw new PangramError("Pangram lost track of the scan.");
  if (task.status === "failed") throw new PangramError(String(task.error || "Pangram couldn't score this answer.").slice(0, 300));
  if (task.status !== "success") return null;
  const score = parsePangramResult(task.result);
  if (!score) throw new PangramError("Pangram's result changed shape; the AI-writing check needs an update.");
  return score;
}
