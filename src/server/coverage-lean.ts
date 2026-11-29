import type { Prisma } from "@prisma/client";
import { schoolYearOf } from "@/src/lib/coverage";
import {
  buildLeanScreenMessages,
  buildLeanStoryMessages,
  combineLeanRuns,
  formatTranscript,
  parseLeanScreenReply,
  parseLeanStoryReply,
  screenOnlyReading,
  storyLean,
  type LeanStoryReading,
  type TranscriptSegment
} from "@/src/lib/coverage-lean";
import { LEAN_RUBRIC_VERSION } from "@/src/lib/coverage-lean-prompts";
import { buildLeanReport, type LeanEntry, type LeanReport } from "@/src/lib/coverage-lean-report";
import type { IdeaBalance } from "@/src/lib/ideas";
import type { CoverageSource } from "@/src/lib/coverage";
import { driveBaseUrl } from "@/src/lib/nas-storage";
import { prisma } from "@/src/lib/prisma";
import { nvidiaApiKey, nvidiaChat } from "@/src/server/nvidia-chat";

/**
 * The political-lean check (Coverage → Political lean), run on demand by an executive producer.
 * Steps, each its own Inngest step (src/server/coverage-lean-schedule.ts):
 * 1. screen: titles only, 40 at a time, sorts stories into none / local_civic / partisan_issue;
 * 2. read: each partisan or opinion story with its YouTube transcript (from InFocus Drive), three
 *    runs for partisan stories, quotes checked against the transcript;
 * 3. report: AllSides-style scores for news and commentary (src/lib/coverage-lean-report.ts).
 * Readings are saved per story and redone only when the story, transcript or rubric changes.
 */

const SCREEN_BATCH = 40;
const SCREEN_MAX_TOKENS = 8_000;
const READ_MAX_TOKENS = 12_000;
const PARTISAN_RUNS = 3;
const TRANSCRIPT_TIMEOUT_MS = 90_000;
/** A run still "running" after this is treated as stuck, so another can start. */
const RUN_STALE_MS = 4 * 60 * 60 * 1000;
export const LEAN_CHECK_EVENT = "coverage/lean.requested";

/** The past two school years: from August 1 of last school year. */
export function leanWindowStart(now = new Date()) {
  return new Date(`${schoolYearOf(now) - 1}-08-01T07:00:00Z`);
}

function fnv(text: string) {
  let hash = 0x811c9dc5;
  for (const char of text) {
    hash ^= char.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

type WindowStory = { id: string; title: string; text: string; url: string | null; storyDate: Date; source: string; groups: string[]; videoId: string | null; opinion: boolean };

const storyHash = (story: WindowStory) => fnv(`${LEAN_RUBRIC_VERSION}\n${story.title}\n${story.text}\n${story.opinion}\n${story.videoId ?? ""}`);

async function windowStories(windowStart: Date) {
  return prisma.coverageStory.findMany({
    where: { storyDate: { gte: windowStart }, inProgress: false },
    select: {
      id: true, title: true, text: true, url: true, storyDate: true, source: true, groups: true, videoId: true, opinion: true,
      leanAnalysis: { select: { inputHash: true, reading: true } }
    },
    orderBy: { storyDate: "desc" }
  });
}

const asReading = (value: Prisma.JsonValue) => value as unknown as LeanStoryReading;

async function saveReading(story: WindowStory, reading: LeanStoryReading) {
  const lean = storyLean(reading);
  const data = {
    inputHash: storyHash(story),
    relevance: reading.relevance,
    opinion: reading.opinion,
    lean,
    confidence: reading.confidence,
    reading: reading as unknown as Prisma.InputJsonValue,
    analyzedAt: new Date()
  };
  await prisma.coverageLeanAnalysis.upsert({ where: { storyId: story.id }, create: { storyId: story.id, ...data }, update: data });
}

/** Screens the next batch of new or changed stories. Returns how many it screened (0 = done). */
export async function screenLeanBatch(windowStart: Date) {
  const apiKey = nvidiaApiKey();
  if (!apiKey) throw new Error("NVIDIA_API_KEY is not set.");
  const stale = (await windowStories(windowStart))
    .filter((story) => story.leanAnalysis?.inputHash !== storyHash(story))
    .slice(0, SCREEN_BATCH);
  if (!stale.length) return 0;
  const inputs = stale.map((story) => ({ key: story.id, title: story.title, text: story.text }));
  const reply = await nvidiaChat(apiKey, { ...buildLeanScreenMessages(inputs), maxTokens: SCREEN_MAX_TOKENS });
  const results = parseLeanScreenReply(reply.content, inputs);
  for (const story of stale) {
    const result = results.get(story.id);
    if (result) await saveReading(story, screenOnlyReading({ ...result, opinion: result.opinion || story.opinion }));
  }
  return results.size;
}

/**
 * Stories that need a full reading: screened as partisan or opinion, or read before without a
 * transcript that may be there now.
 */
export async function storiesToRead(windowStart: Date) {
  return (await windowStories(windowStart))
    .filter((story) => {
      const reading = story.leanAnalysis ? asReading(story.leanAnalysis.reading) : null;
      if (!reading || story.leanAnalysis?.inputHash !== storyHash(story)) return false;
      // The title screen misses partisan stories (a surveillance-camera story, gas prices and a
      // war), so local civic ones are read in full too; only clearly apolitical ones are skipped.
      if (reading.depth === "screen") return reading.relevance !== "none" || reading.opinion;
      return !reading.transcript && Boolean(story.videoId);
    })
    .map((story) => story.id);
}

/** The video's captions: saved ones, else read through InFocus Drive. Null when Drive can't get them. */
export async function loadTranscript(videoId: string): Promise<TranscriptSegment[] | null> {
  const saved = await prisma.coverageTranscript.findUnique({ where: { videoId } });
  if (saved) return saved.segments as unknown as TranscriptSegment[];
  const token = process.env.DRIVE_SERVICE_TOKEN?.trim();
  if (!token) return null;
  try {
    const response = await fetch(`${driveBaseUrl()}/api/service/youtube/transcript/${encodeURIComponent(videoId)}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(TRANSCRIPT_TIMEOUT_MS)
    });
    if (!response.ok) throw new Error(`Drive returned HTTP ${response.status}`);
    const body = (await response.json()) as { segments?: TranscriptSegment[]; automatic?: boolean | null };
    const segments = Array.isArray(body.segments) ? body.segments.filter((segment) => typeof segment?.text === "string" && typeof segment.start === "number") : [];
    await prisma.coverageTranscript.upsert({
      where: { videoId },
      create: { videoId, segments: segments as unknown as Prisma.InputJsonValue, automatic: body.automatic ?? null },
      update: { segments: segments as unknown as Prisma.InputJsonValue, automatic: body.automatic ?? null, fetchedAt: new Date() }
    });
    return segments;
  } catch (error) {
    // Not saved: the next check tries again.
    console.error("Lean check: transcript unavailable", error instanceof Error ? error.message : error);
    return null;
  }
}

const dateLabel = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", month: "long", year: "numeric" });

/** One story's full reading: transcript, one run (three when partisan), quote checks, saved. */
export async function readLeanStory(storyId: string) {
  const apiKey = nvidiaApiKey();
  if (!apiKey) throw new Error("NVIDIA_API_KEY is not set.");
  const story = await prisma.coverageStory.findUnique({
    where: { id: storyId },
    select: { id: true, title: true, text: true, url: true, storyDate: true, source: true, groups: true, videoId: true, opinion: true, leanAnalysis: { select: { reading: true } } }
  });
  if (!story) return { status: "missing" as const };
  const screened = story.leanAnalysis ? asReading(story.leanAnalysis.reading) : null;
  const segments = story.videoId ? await loadTranscript(story.videoId) : null;
  const opinion = story.opinion || Boolean(screened?.opinion);
  const messages = buildLeanStoryMessages({
    title: story.text || story.title,
    date: dateLabel.format(story.storyDate),
    opinion,
    transcript: segments?.length ? formatTranscript(segments) : null
  });
  const runs = screened?.relevance === "partisan_issue" ? PARTISAN_RUNS : 1;
  const settled = await Promise.allSettled(
    Array.from({ length: runs }, () => nvidiaChat(apiKey, { ...messages, maxTokens: READ_MAX_TOKENS }))
  );
  const readings = settled.flatMap((result) => {
    if (result.status !== "fulfilled") return [];
    try {
      return [parseLeanStoryReply(result.value.content, { segments: segments ?? [], title: story.text || story.title })];
    } catch {
      return [];
    }
  });
  if (!readings.length) throw new Error("Every reading of this story failed.");
  const reading = combineLeanRuns(readings);
  await saveReading(story, { ...reading, opinion: opinion || reading.opinion });
  return { status: "read" as const, relevance: reading.relevance, transcript: reading.transcript, runs: readings.length };
}

/** Builds and saves the run's report from every saved reading in its window. */
export async function finishLeanRun(runId: string) {
  const run = await prisma.coverageLeanRun.findUniqueOrThrow({ where: { id: runId }, select: { windowStart: true } });
  const stories = await windowStories(run.windowStart);
  const entries: LeanEntry[] = stories.flatMap((story) =>
    story.leanAnalysis
      ? [{
          id: story.id,
          title: story.title,
          url: story.url,
          storyDate: story.storyDate.toISOString(),
          source: story.source as CoverageSource,
          groups: story.groups,
          videoId: story.videoId,
          reading: asReading(story.leanAnalysis.reading)
        }]
      : []
  );
  const report = buildLeanReport(entries, run.windowStart);
  await prisma.coverageLeanRun.update({
    where: { id: runId },
    data: { status: "done", progress: "", report: report as unknown as Prisma.InputJsonValue, finishedAt: new Date() }
  });
  return { stories: entries.length, partisan: report.totals.relevance.partisan_issue };
}

export async function setLeanRunProgress(runId: string, progress: string) {
  await prisma.coverageLeanRun.update({ where: { id: runId }, data: { progress } });
}

export async function failLeanRun(runId: string, error: string) {
  await prisma.coverageLeanRun.update({ where: { id: runId }, data: { status: "failed", error: error.slice(0, 500), finishedAt: new Date() } });
}

export type LeanRunView = {
  id: string;
  status: "running" | "done" | "failed";
  progress: string;
  error: string | null;
  createdAt: string;
  finishedAt: string | null;
  requestedBy: string | null;
  /** The newest finished report, which may be from an earlier run while this one works. */
  report: unknown;
  reportAt: string | null;
};

/** The newest run, for the Political lean tab. */
export async function latestLeanRun(): Promise<LeanRunView | null> {
  const run = await prisma.coverageLeanRun.findFirst({ orderBy: { createdAt: "desc" } });
  if (!run) return null;
  const requester = run.requestedById
    ? await prisma.user.findUnique({ where: { id: run.requestedById }, select: { name: true } })
    : null;
  const stuck = run.status === "running" && Date.now() - run.createdAt.getTime() > RUN_STALE_MS;
  const done = run.status === "done" ? run : await prisma.coverageLeanRun.findFirst({ where: { status: "done" }, orderBy: { createdAt: "desc" } });
  return {
    id: run.id,
    status: stuck ? "failed" : (run.status as LeanRunView["status"]),
    progress: run.progress,
    error: stuck ? "The check stopped before it finished." : run.error,
    createdAt: run.createdAt.toISOString(),
    finishedAt: run.finishedAt?.toISOString() ?? null,
    requestedBy: requester?.name ?? null,
    report: done?.report ?? null,
    reportAt: done?.finishedAt?.toISOString() ?? null
  };
}

/** Starts a check unless one is already running. */
export async function startLeanRun(userId: string, send: (runId: string) => Promise<void>, now = new Date()) {
  const running = await prisma.coverageLeanRun.findFirst({
    where: { status: "running", createdAt: { gt: new Date(now.getTime() - RUN_STALE_MS) } },
    select: { id: true }
  });
  if (running) return { runId: running.id, started: false };
  const run = await prisma.coverageLeanRun.create({
    data: { requestedById: userId, windowStart: leanWindowStart(now), progress: "Starting" },
    select: { id: true }
  });
  await send(run.id);
  return { runId: run.id, started: true };
}

/**
 * For the Ideas run: when the newest lean check found story choice lopsided, which side the
 * political stories centered and on what. Null otherwise. Never throws: Ideas runs without it.
 */
export async function loadIdeaBalance(): Promise<IdeaBalance | null> {
  try {
    const run = await prisma.coverageLeanRun.findFirst({ where: { status: "done" }, orderBy: { createdAt: "desc" }, select: { report: true } });
    const selection = (run?.report as unknown as LeanReport | null)?.selection;
    if (!selection?.lopsided) return null;
    const coveredSide = selection.lopsided;
    const issues = selection.issues.filter((issue) => issue.side === coveredSide).slice(0, 5).map((issue) => issue.issue);
    return { coveredSide, issues };
  } catch (error) {
    console.error("Ideas balance unavailable", error instanceof Error ? error.message : error);
    return null;
  }
}
