import { beforeEach, describe, expect, it, vi } from "vitest";
import { coverageTagHash } from "@/src/lib/coverage";

const m = vi.hoisted(() => ({
  rows: vi.fn(),
  cycles: vi.fn(),
  storyFindMany: vi.fn(),
  upsert: vi.fn(),
  update: vi.fn(),
  deleteMany: vi.fn(),
  chat: vi.fn(),
  key: vi.fn(),
  wpConfig: vi.fn(),
  categories: vi.fn(),
  posts: vi.fn()
}));

vi.mock("@/src/lib/prisma", () => ({
  prisma: {
    packageProgressRow: { findMany: m.rows },
    packageCycle: { findMany: m.cycles },
    coverageStory: { findMany: m.storyFindMany, upsert: m.upsert, update: m.update, deleteMany: m.deleteMany }
  }
}));
vi.mock("@/src/server/nvidia-chat", () => ({ nvidiaApiKey: m.key, nvidiaChat: m.chat }));
vi.mock("@/src/server/wordpress-client", () => ({
  WordpressError: class extends Error { constructor(message: string, readonly status?: number) { super(message); } },
  wordpressConfig: m.wpConfig,
  listWordpressCategories: m.categories,
  listWordpressPublishedPosts: m.posts
}));

import {
  attachYoutubeVideos,
  dedupeSiteAndPackages,
  loadPackageCandidates,
  loadWebsiteCandidates,
  saveCoverageCandidates,
  tagCoverageBatch,
  type CoverageCandidate
} from "@/src/server/coverage";

const now = new Date("2026-11-28T22:00:00Z");

function row(id: string, overrides: Record<string, unknown> = {}) {
  return { id, cycleNumber: 3, groupTopic: "", finalCutToss: "", queuedForShowDate: null, createdAt: new Date("2026-11-01T00:00:00Z"), youtubePublication: null, ...overrides };
}

beforeEach(() => {
  Object.values(m).forEach((mock) => mock.mockReset());
  m.cycles.mockResolvedValue([{ cycleNumber: 3, finalCutDate: new Date("2026-12-11T08:00:00Z") }]);
});

describe("loadPackageCandidates", () => {
  it("uses the show date when aired, the Final Cut date while in the works, and skips packages with no topic", async () => {
    m.rows.mockResolvedValue([
      row("aired", { groupTopic: "Flea market", queuedForShowDate: "2026-11-18",
        youtubePublication: { status: "PUBLISHED", title: "End of an era", videoId: "v1", publishedAt: null, wordpressUrl: "https://infocusnews.tv/2706/x/", wordpressPostId: 2706 } }),
      row("working", { groupTopic: "Water polo season", finalCutToss: "Our next story..." }),
      row("blank")
    ]);
    const { candidates, postIds } = await loadPackageCandidates(now);
    expect([...postIds]).toEqual([2706]);
    expect(candidates).toHaveLength(2);
    expect(candidates[0]).toMatchObject({
      sourceKey: "package:aired", title: "End of an era", inProgress: false, url: "https://infocusnews.tv/2706/x/",
      text: "Flea market — End of an era", storyDate: new Date("2026-11-18T19:00:00Z")
    });
    expect(candidates[1]).toMatchObject({ sourceKey: "package:working", inProgress: true, storyDate: new Date("2026-12-11T08:00:00Z") });
  });
});

describe("loadWebsiteCandidates", () => {
  it("is null without the site, and leaves out bulletins, show episodes and bulletin-only posts", async () => {
    m.wpConfig.mockReturnValueOnce(null);
    await expect(loadWebsiteCandidates()).resolves.toBeNull();

    m.wpConfig.mockReturnValue({ baseUrl: "https://infocusnews.tv" });
    m.categories.mockResolvedValue([{ id: 50, name: "Bulletin" }, { id: 6, name: "Features" }]);
    const post = (id: number, title: string, categories = [6]) => ({ id, title: { rendered: title }, date_gmt: "2026-11-04T17:05:00", link: `https://infocusnews.tv/${id}/`, categories });
    m.posts.mockResolvedValueOnce([post(1, "Mamahuhu Mahjong Mondays"), post(2, "BULLETIN 11-4"), post(3, "InFocus News | Friday"), post(4, "Daily notes", [50]), post(5, "Paly&#8217;s band")]);
    const candidates = await loadWebsiteCandidates();
    expect(candidates?.map((candidate) => candidate.title)).toEqual(["Mamahuhu Mahjong Mondays", "Paly’s band"]);
    expect(candidates?.[0]).toMatchObject({ sourceKey: "website:1", storyDate: new Date("2026-11-04T17:05:00Z"), inProgress: false });
  });
});

describe("saveCoverageCandidates", () => {
  it("writes only new or changed stories and removes stories that are gone", async () => {
    const same = { sourceKey: "website:1", source: "website" as const, title: "A", text: "A", url: null, storyDate: now, inProgress: false, videoId: null, opinion: false };
    m.storyFindMany.mockResolvedValue([{ id: "s1", ...same }, { id: "s2", ...same, sourceKey: "website:2" }]);
    const result = await saveCoverageCandidates("website", [same, { ...same, sourceKey: "website:3", title: "New" }]);
    expect(result).toEqual({ source: "website", stories: 2, changed: 1, removed: 1 });
    expect(m.upsert).toHaveBeenCalledTimes(1);
    expect(m.upsert.mock.calls[0][0].where).toEqual({ sourceKey: "website:3" });
    expect(m.deleteMany).toHaveBeenCalledWith({ where: { id: { in: ["s2"] } } });
  });
});

describe("tagCoverageBatch", () => {
  it("does nothing without a key, and is done when every story is tagged", async () => {
    m.key.mockReturnValueOnce(null);
    await expect(tagCoverageBatch()).resolves.toEqual({ status: "not_configured" });
    m.key.mockReturnValue("key");
    m.storyFindMany.mockResolvedValue([{ sourceKey: "website:1", title: "A", text: "A", storyDate: now, source: "website", taggedHash: coverageTagHash("A") }]);
    await expect(tagCoverageBatch()).resolves.toEqual({ status: "done" });
    expect(m.chat).not.toHaveBeenCalled();
  });

  it("tags stale stories and saves the hash of the text it read", async () => {
    m.key.mockReturnValue("key");
    m.storyFindMany.mockResolvedValue([
      { sourceKey: "website:1", title: "Paly football", text: "Paly football", storyDate: now, source: "website", taggedHash: null },
      { sourceKey: "website:2", title: "Molly Tea", text: "Molly Tea", storyDate: now, source: "website", taggedHash: "old" }
    ]);
    m.chat.mockResolvedValue({ content: '{"tags":[{"n":1,"groups":["football"]}]}', inputTokens: 10, outputTokens: 5 });
    await expect(tagCoverageBatch()).resolves.toEqual({ status: "tagged", tagged: 1, skipped: 1, inputTokens: 10, outputTokens: 5 });
    expect(m.update).toHaveBeenCalledTimes(1);
    expect(m.update.mock.calls[0][0]).toMatchObject({
      where: { sourceKey: "website:1" },
      data: { groups: ["football"], taggedHash: coverageTagHash("Paly football") }
    });
  });
});

describe("dedupeSiteAndPackages", () => {
  const candidate = (sourceKey: string, title: string, extra: Partial<CoverageCandidate> = {}): CoverageCandidate => ({
    sourceKey, source: sourceKey.startsWith("package") ? "package" : "website", title, text: title, url: null, storyDate: now,
    inProgress: false, videoId: null, opinion: false, ...extra
  });

  it("keeps one row per story across packages and website posts", () => {
    const result = dedupeSiteAndPackages({
      packages: [
        candidate("package:auto", "End of an era", { videoId: "v1" }),
        candidate("package:old", "Breaking The ICE Pt.2"),
        candidate("package:working", "Gas Prices", { inProgress: true }),
        candidate("package:unique", "Water polo")
      ],
      posts: [
        candidate("website:2706", "End of an Era"),
        candidate("website:9", "Same video", { videoId: "v1" }),
        candidate("website:10", "Breaking the ICE Part 2", { videoId: "v2" }),
        candidate("website:11", "Gas Prices", { videoId: "v3" }),
        candidate("website:12", "End Of An Era!")
      ],
      postIds: new Set([2706]),
      videoIds: new Set(["v1"])
    });
    expect(result.posts.map((post) => post.sourceKey)).toEqual(["website:10", "website:11"]);
    expect(result.packages.map((pkg) => pkg.sourceKey)).toEqual(["package:auto", "package:working", "package:unique"]);
  });
});

describe("attachYoutubeVideos", () => {
  it("gives a post with no video the video of its same-titled YouTube upload", async () => {
    m.storyFindMany.mockResolvedValue([{ id: "s1", title: "Iran’s Regime Change" }, { id: "s2", title: "Something else" }]);
    const { normalizeStoryTitle } = await import("@/src/lib/coverage");
    await expect(attachYoutubeVideos([{ key: normalizeStoryTitle("Iran's Regime Change"), videoId: "vid" }])).resolves.toBe(1);
    expect(m.update).toHaveBeenCalledWith({ where: { id: "s1" }, data: { videoId: "vid" } });
  });

  it("keeps a borrowed video when the site still sends the post without one", async () => {
    m.storyFindMany.mockResolvedValue([{ id: "s1", sourceKey: "website:1", title: "A", text: "A", url: null, storyDate: now, inProgress: false, videoId: "vid", opinion: false }]);
    const result = await saveCoverageCandidates("website", [{ sourceKey: "website:1", source: "website", title: "A", text: "A", url: null, storyDate: now, inProgress: false, videoId: null, opinion: false }]);
    expect(result.changed).toBe(0);
  });
});
