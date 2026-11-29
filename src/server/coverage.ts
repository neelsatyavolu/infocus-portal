import {
  COVERAGE_TAG_BATCH,
  buildCoverageTagMessages,
  coverageGapsForIdeas,
  coverageTagHash,
  coverageTagText,
  normalizeStoryTitle,
  parseCoverageTagReply,
  storyTitleKeys,
  type CoverageGap,
  type CoverageSource,
  type CoverageStoryView,
  type CoverageTagInput
} from "@/src/lib/coverage";
import { pacificDateKey } from "@/src/lib/deadlines";
import { decodeHtmlEntities } from "@/src/lib/news-alerts";
import { prisma } from "@/src/lib/prisma";
import { nvidiaApiKey, nvidiaChat } from "@/src/server/nvidia-chat";
import { WordpressError, listWordpressCategories, listWordpressPublishedPosts, wordpressConfig } from "@/src/server/wordpress-client";

/**
 * The Coverage Map's data (/coverage). The daily sync (src/server/coverage-schedule.ts) copies
 * infocusnews.tv posts and Portal packages into CoverageStory, then tags new or changed ones
 * with NVIDIA, a batch per step.
 */

export type CoverageCandidate = {
  sourceKey: string;
  source: CoverageSource;
  title: string;
  text: string;
  url: string | null;
  storyDate: Date;
  inProgress: boolean;
  /** The story's YouTube video, for the political-lean check. */
  videoId: string | null;
  /** Commentary or editorial. */
  opinion: boolean;
};

const OPINION_CATEGORIES = new Set(["commentary", "editorial"]);
const YOUTUBE_ID = /(?:youtube(?:-nocookie)?\.com\/(?:embed\/|watch\?v=|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/;

/** The YouTube id in a website post's video field (an embed code or a watch URL). */
export function youtubeIdIn(value: unknown): string | null {
  return typeof value === "string" ? value.match(YOUTUBE_ID)?.[1] ?? null : null;
}

// The site's daily announcements and full-show episodes are not stories about anyone.
const NOT_A_STORY = /^(bulletin\b|infocus news \|)/i;
const SKIPPED_CATEGORIES = new Set(["bulletin", "uncategorized"]);
// The site's archive goes back to 2021; this is far past it and keeps a bad reply from looping.
const MAX_WEBSITE_PAGES = 20;
const MAX_TAG_TOKENS = 12_000;

/** Every published infocusnews.tv story, or null when the site isn't configured. */
export async function loadWebsiteCandidates(): Promise<CoverageCandidate[] | null> {
  const config = wordpressConfig();
  if (!config) return null;
  const categories = await listWordpressCategories(config);
  const idsNamed = (names: Set<string>) =>
    new Set(categories.filter((category) => names.has(category.name.trim().toLowerCase())).map((category) => category.id));
  const skipped = idsNamed(SKIPPED_CATEGORIES);
  const opinionIds = idsNamed(OPINION_CATEGORIES);
  const posts = [];
  for (let page = 1; page <= MAX_WEBSITE_PAGES; page++) {
    try {
      const batch = await listWordpressPublishedPosts(config, page);
      posts.push(...batch);
      if (batch.length < 100) break;
    } catch (error) {
      // Asking past the last page is a 400 when the post count is a multiple of 100.
      if (page > 1 && error instanceof WordpressError && error.status === 400) break;
      throw error;
    }
  }
  return posts.flatMap((post): CoverageCandidate[] => {
    const title = decodeHtmlEntities(post.title.rendered).replace(/\s+/g, " ").trim();
    const storyDate = new Date(`${post.date_gmt}Z`);
    const onlySkipped = post.categories.length > 0 && post.categories.every((id) => skipped.has(id));
    if (!title || NOT_A_STORY.test(title) || onlySkipped || Number.isNaN(storyDate.getTime()) || storyDate.getUTCFullYear() < 2000) return [];
    return [{
      sourceKey: `website:${post.id}`, source: "website", title, text: coverageTagText([title]), url: post.link, storyDate, inProgress: false,
      videoId: youtubeIdIn(post.meta?.video), opinion: post.categories.some((id) => opinionIds.has(id))
    }];
  });
}

function showDateTime(dateKey: string) {
  return new Date(`${dateKey}T19:00:00Z`);
}

/** Every package with a topic. `postIds` and `videoIds` are the website posts and videos these packages became. */
export async function loadPackageCandidates(now = new Date()) {
  const [rows, cycles] = await Promise.all([
    prisma.packageProgressRow.findMany({
      select: {
        id: true, cycleNumber: true, groupTopic: true, finalCutToss: true, queuedForShowDate: true, createdAt: true, category: true,
        youtubePublication: { select: { status: true, title: true, videoId: true, publishedAt: true, wordpressUrl: true, wordpressPostId: true } }
      }
    }),
    prisma.packageCycle.findMany({ select: { cycleNumber: true, finalCutDate: true } })
  ]);
  const finalCutDates = new Map(cycles.map((cycle) => [cycle.cycleNumber, cycle.finalCutDate]));
  const today = pacificDateKey(now);
  const postIds = new Set<number>();
  const videoIds = new Set<string>();
  const candidates = rows.flatMap((row): CoverageCandidate[] => {
    const publication = row.youtubePublication;
    if (publication?.wordpressPostId) postIds.add(publication.wordpressPostId);
    if (publication?.videoId) videoIds.add(publication.videoId);
    const title = (publication?.title || row.groupTopic).replace(/\s+/g, " ").trim();
    if (!title) return [];
    const aired = publication?.status === "PUBLISHED" || (row.queuedForShowDate !== null && row.queuedForShowDate <= today);
    const storyDate = row.queuedForShowDate
      ? showDateTime(row.queuedForShowDate)
      : publication?.publishedAt ?? finalCutDates.get(row.cycleNumber) ?? row.createdAt;
    const url = publication?.wordpressUrl ?? (publication?.videoId ? `https://www.youtube.com/watch?v=${publication.videoId}` : null);
    return [{
      sourceKey: `package:${row.id}`,
      source: "package",
      title,
      text: coverageTagText([row.groupTopic, publication?.title, row.finalCutToss]),
      url,
      storyDate,
      inProgress: !aired,
      videoId: publication?.videoId ?? null,
      opinion: row.category === "COMMENTARY"
    }];
  });
  return { candidates, postIds, videoIds };
}

/**
 * One story, one row: a website post that a package became (by post id or video) is dropped for
 * the package; an aired package with no YouTube upload of its own (older packages, posted by
 * hand) is dropped for the website post with the same title, which has the video and the link.
 */
export function dedupeSiteAndPackages(input: {
  packages: CoverageCandidate[];
  posts: CoverageCandidate[];
  postIds: Set<number>;
  videoIds: Set<string>;
}) {
  // Same title: the copy with the video wins (a package with an upload beats a post without one).
  const packagesWithVideo = new Set(input.packages.filter((pkg) => pkg.videoId).map((pkg) => normalizeStoryTitle(pkg.title)));
  const posts = input.posts.filter(
    (post) =>
      !input.postIds.has(Number(post.sourceKey.split(":")[1])) &&
      !(post.videoId && input.videoIds.has(post.videoId)) &&
      !(!post.videoId && packagesWithVideo.has(normalizeStoryTitle(post.title)))
  );
  const postTitles = new Set(posts.map((post) => normalizeStoryTitle(post.title)));
  const packages = input.packages.filter(
    (pkg) => pkg.inProgress || pkg.videoId !== null || !postTitles.has(normalizeStoryTitle(pkg.title))
  );
  return { packages, posts };
}

/**
 * Makes CoverageStory match `candidates` for one source: adds new stories, updates changed ones
 * (keeping their tags until the tagger reaches them) and removes stories that are gone.
 */
export async function saveCoverageCandidates(source: CoverageSource, candidates: CoverageCandidate[]) {
  const existing = await prisma.coverageStory.findMany({
    where: { source },
    select: { id: true, sourceKey: true, title: true, text: true, url: true, storyDate: true, inProgress: true, videoId: true, opinion: true }
  });
  const byKey = new Map(existing.map((story) => [story.sourceKey, story]));
  const keep = new Set(candidates.map((candidate) => candidate.sourceKey));
  // A post with no video of its own keeps one borrowed from its YouTube copy (attachYoutubeVideos).
  const withVideo = candidates.map((candidate) => ({ ...candidate, videoId: candidate.videoId ?? byKey.get(candidate.sourceKey)?.videoId ?? null }));
  const changed = withVideo.filter((candidate) => {
    const story = byKey.get(candidate.sourceKey);
    return !story || story.title !== candidate.title || story.text !== candidate.text || story.url !== candidate.url
      || story.storyDate.getTime() !== candidate.storyDate.getTime() || story.inProgress !== candidate.inProgress
      || story.videoId !== candidate.videoId || story.opinion !== candidate.opinion;
  });
  const removed = existing.filter((story) => !keep.has(story.sourceKey)).map((story) => story.id);
  for (const candidate of changed) {
    const { sourceKey, ...data } = candidate;
    await prisma.coverageStory.upsert({ where: { sourceKey }, create: candidate, update: data });
  }
  if (removed.length) await prisma.coverageStory.deleteMany({ where: { id: { in: removed } } });
  return { source, stories: candidates.length, changed: changed.length, removed: removed.length };
}

/**
 * Website posts and packages with no video borrow the video of the YouTube upload with the same
 * title, so the lean check can read their captions ("Iran's Regime Change" was posted without one).
 */
export async function attachYoutubeVideos(matches: { key: string; videoId: string }[]) {
  if (!matches.length) return 0;
  const byKey = new Map(matches.map((match) => [match.key, match.videoId]));
  const bare = await prisma.coverageStory.findMany({ where: { videoId: null, source: { in: ["website", "package"] } }, select: { id: true, title: true } });
  let attached = 0;
  for (const story of bare) {
    const videoId = storyTitleKeys(story.title).map((key) => byKey.get(key)).find(Boolean);
    if (!videoId) continue;
    await prisma.coverageStory.update({ where: { id: story.id }, data: { videoId } });
    attached += 1;
  }
  return attached;
}

/** One source's saved stories, for dedupe when that source can't be read today. */
export async function savedStories(source: CoverageSource) {
  return prisma.coverageStory.findMany({ where: { source }, select: { title: true, videoId: true } });
}

/** The next stories to tag: never tagged, or their text changed since. */
async function untaggedStories(): Promise<CoverageTagInput[]> {
  const stories = await prisma.coverageStory.findMany({
    select: { sourceKey: true, title: true, text: true, storyDate: true, source: true, taggedHash: true },
    orderBy: { storyDate: "desc" }
  });
  return stories
    .filter((story) => story.taggedHash !== coverageTagHash(story.text))
    .slice(0, COVERAGE_TAG_BATCH)
    .map((story) => ({ key: story.sourceKey, title: story.title, text: story.text, storyDate: story.storyDate, source: story.source as CoverageSource }));
}

export type CoverageTagResult = { status: "not_configured" | "done" } | { status: "tagged"; tagged: number; skipped: number; inputTokens: number; outputTokens: number };

/** Tags one batch. "done" when nothing is left. */
export async function tagCoverageBatch(): Promise<CoverageTagResult> {
  const apiKey = nvidiaApiKey();
  if (!apiKey) return { status: "not_configured" };
  const stories = await untaggedStories();
  if (!stories.length) return { status: "done" };
  const reply = await nvidiaChat(apiKey, { ...buildCoverageTagMessages(stories), maxTokens: MAX_TAG_TOKENS });
  const tags = parseCoverageTagReply(reply.content, stories);
  const now = new Date();
  for (const story of stories) {
    const groups = tags.get(story.key);
    if (!groups) continue;
    await prisma.coverageStory.update({
      where: { sourceKey: story.key },
      data: { groups, taggedHash: coverageTagHash(story.text), taggedAt: now }
    });
  }
  return { status: "tagged", tagged: tags.size, skipped: stories.length - tags.size, inputTokens: reply.inputTokens, outputTokens: reply.outputTokens };
}

export async function listCoverageStories(): Promise<CoverageStoryView[]> {
  const stories = await prisma.coverageStory.findMany({
    select: { id: true, source: true, title: true, url: true, storyDate: true, inProgress: true, groups: true },
    orderBy: { storyDate: "desc" }
  });
  return stories.map((story) => ({ ...story, source: story.source as CoverageSource, storyDate: story.storyDate.toISOString() }));
}

/** When the newest tag was saved: the page's "Updated" line. */
export async function lastCoverageTaggedAt() {
  const latest = await prisma.coverageStory.findFirst({ where: { taggedAt: { not: null } }, orderBy: { taggedAt: "desc" }, select: { taggedAt: true } });
  return latest?.taggedAt ?? null;
}

/** For the ideas prompt. Never throws: ideas still run without the map. */
export async function loadCoverageGaps(now = new Date()): Promise<CoverageGap[]> {
  try {
    const stories = await listCoverageStories();
    return stories.some((story) => story.groups.length > 0) ? coverageGapsForIdeas(stories, now) : [];
  } catch (error) {
    console.error("Coverage gaps for ideas failed", error instanceof Error ? error.message : error);
    return [];
  }
}
