import { createHash } from "node:crypto";
import { countWords, parseAnswers } from "@/src/lib/applications/answers";
import { detectableAnswers, parseAiDetection, type AiDetectionEntry, type AiDetectionMap } from "@/src/lib/applications/ai-detection";
import { parseApplicationConfig } from "@/src/lib/applications/config";
import { inngest } from "@/src/lib/inngest";
import { prisma } from "@/src/lib/prisma";
import type { ApplicationsViewer } from "@/src/server/applications/access";
import { audit } from "@/src/server/applications/rounds";
import {
  decryptPangramLogin,
  encryptPangramLogin,
  PangramError,
  pangramPoll,
  pangramSignIn,
  pangramSubmit,
  type PangramLogin,
  type PangramScore
} from "@/src/server/applications/pangram";
import { getProgramSettings } from "@/src/server/program-settings";

/**
 * The Pangram AI-writing check for applications. On submit (and from the Applicants list's
 * "Check AI writing"), an Inngest job scans each answer over 100 words with the Pangram login saved
 * in round Settings and stores the result per answer on Application.aiDetection. An answer is
 * scanned again only when its text changes. Applicant text never goes into Inngest step state:
 * each step reads it from the database by key.
 */

export const AI_DETECTION_EVENT = "applications/ai-detection.requested";

function authSecret() {
  const secret = process.env.APP_AUTH_SECRET?.trim() ?? "";
  if (!secret) throw new Error("The AI-writing check is unavailable (APP_AUTH_SECRET missing).");
  return secret;
}

export function answerHash(text: string) {
  return createHash("sha256").update(text).digest("base64url").slice(0, 22);
}

// ---- Saved login ------------------------------------------------------------------------------------

async function savedLogin(): Promise<PangramLogin | null> {
  const settings = await getProgramSettings();
  return settings.pangramLoginCipher ? decryptPangramLogin(settings.pangramLoginCipher, authSecret()) : null;
}

/** What round Settings shows: whether a login is saved, and its email (never the password). */
export async function pangramStatus() {
  const login = await savedLogin();
  return { connected: Boolean(login), email: login?.email ?? null };
}

/** Signs in once to prove the login works, then saves it encrypted. Callers check canManage. */
export async function savePangramLogin(viewer: ApplicationsViewer, login: PangramLogin) {
  try {
    await pangramSignIn(login);
  } catch (error) {
    throw new Error(error instanceof PangramError ? error.message : "Couldn't reach Pangram to check the login.");
  }
  const settings = await getProgramSettings();
  await prisma.programSetting.update({ where: { id: settings.id }, data: { pangramLoginCipher: encryptPangramLogin(login, authSecret()) } });
  return { connected: true, email: login.email, savedBy: viewer.userId };
}

export async function clearPangramLogin() {
  const settings = await getProgramSettings();
  await prisma.programSetting.update({ where: { id: settings.id }, data: { pangramLoginCipher: null } });
}

// ---- Queueing -----------------------------------------------------------------------------------------

/** Called after a submit. Never fails the submit: a missed scan can be run from the Applicants list. */
export async function queueAiDetection(applicationId: string) {
  try {
    if (!(await savedLogin())) return;
    await inngest.send({ name: AI_DETECTION_EVENT, data: { applicationId } });
  } catch (error) {
    console.error("[applications] couldn't queue the AI-writing check", applicationId, error);
  }
}

/** "Check AI writing": queue every submitted, real application in the round. Unchanged answers are skipped by the job. */
export async function queueRoundAiDetection(viewer: ApplicationsViewer, roundId: string) {
  if (!(await savedLogin())) throw new Error("Save a Pangram login in this round's Settings first.");
  const rows = await prisma.application.findMany({ where: { roundId, status: "SUBMITTED", isMock: false }, select: { id: true } });
  if (rows.length) await inngest.send(rows.map((row) => ({ name: AI_DETECTION_EVENT, data: { applicationId: row.id } })));
  await audit(roundId, null, viewer.userId, "application.ai_detection_queued", { count: rows.length });
  return { queued: rows.length };
}

// ---- Job steps ------------------------------------------------------------------------------------------

async function currentAnswers(applicationId: string) {
  const application = await prisma.application.findUnique({ where: { id: applicationId }, include: { round: true } });
  if (!application || application.status !== "SUBMITTED" || application.isMock) return null;
  const items = detectableAnswers(parseAnswers(application.answers), parseApplicationConfig(application.round.config));
  return { items: items.map((item) => ({ ...item, hash: answerHash(item.text) })), stored: parseAiDetection(application.aiDetection) };
}

/** Keys and hashes (no text) of the answers that need a scan: new, changed, or failed last time. */
export async function planAiDetection(applicationId: string) {
  if (!(await savedLogin())) return [];
  const current = await currentAnswers(applicationId);
  if (!current) return [];
  return current.items
    .filter((item) => {
      const stored = current.stored[item.key];
      return !stored || stored.hash !== item.hash || stored.error !== undefined;
    })
    .map((item) => ({ key: item.key, hash: item.hash }));
}

async function record(applicationId: string, key: string, entry: AiDetectionEntry) {
  // One atomic jsonb merge, so two answers finishing together can't overwrite each other.
  const patch = JSON.stringify({ [key]: entry });
  await prisma.$executeRaw`UPDATE "applications" SET "aiDetection" = COALESCE("aiDetection", '{}'::jsonb) || ${patch}::jsonb WHERE "id" = ${applicationId}`;
}

export async function recordAiDetectionFailure(applicationId: string, key: string, hash: string, message: string) {
  await record(applicationId, key, { hash, error: message.slice(0, 300), checkedAt: new Date().toISOString() });
}

/** Submits one answer. Returns the task id, or null when it was skipped or a failure was recorded. */
export async function submitAiDetection(applicationId: string, key: string, hash: string) {
  const current = await currentAnswers(applicationId);
  const item = current?.items.find((candidate) => candidate.key === key);
  // Changed or unsubmitted since planning: a later run (the next submit) picks it up.
  if (!item || item.hash !== hash) return null;
  const login = await savedLogin();
  if (!login) return null;
  try {
    return await pangramSubmit(await pangramSignIn(login), item.text);
  } catch (error) {
    if (!(error instanceof PangramError)) throw error;
    await recordAiDetectionFailure(applicationId, key, hash, error.message);
    return null;
  }
}

/** One status check. True once the answer has a stored result or failure. */
export async function pollAiDetection(applicationId: string, key: string, hash: string, taskId: string) {
  const login = await savedLogin();
  if (!login) return true;
  let score: PangramScore | null;
  try {
    score = await pangramPoll(await pangramSignIn(login), taskId);
  } catch (error) {
    if (!(error instanceof PangramError)) throw error;
    await recordAiDetectionFailure(applicationId, key, hash, error.message);
    return true;
  }
  if (!score) return false;
  const current = await currentAnswers(applicationId);
  const words = countWords(current?.items.find((item) => item.key === key)?.text ?? "");
  await record(applicationId, key, { hash, words, ...score, checkedAt: new Date().toISOString() });
  return true;
}

/** For the reviewer page: stored results that still match each answer's current text. */
export function currentAiDetection(stored: unknown, items: { key: string; text: string }[]): AiDetectionMap {
  const parsed = parseAiDetection(stored);
  return Object.fromEntries(
    items.flatMap((item) => {
      const entry = parsed[item.key];
      return entry && entry.hash === answerHash(item.text) ? [[item.key, entry]] : [];
    })
  );
}
