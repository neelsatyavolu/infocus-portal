import { inngest } from "@/src/lib/inngest";
import { loadPackageCandidates, loadWebsiteCandidates, saveCoverageCandidates, tagCoverageBatch } from "@/src/server/coverage";
import { loadYoutubeCandidates, normalizeStoryTitle } from "@/src/server/coverage-youtube";

/** Asks for a coverage sync now. */
export const COVERAGE_SYNC_EVENT = "coverage/sync.requested";

// 40 stories a batch: enough for the whole archive (about 1,050 stories) on the first run, a batch or two after.
const MAX_TAG_BATCHES = 30;

export const syncCoverageDaily = inngest.createFunction(
  { id: "coverage-sync-daily", singleton: { mode: "skip" }, retries: 2 },
  // 22:30 UTC, an hour before the ideas run, so its coverage gaps are fresh.
  [{ cron: "30 22 * * *" }, { event: COVERAGE_SYNC_EVENT }],
  async ({ step }) => {
    const packages = await step.run("sync-packages", async () => {
      const { candidates, postIds, videoIds } = await loadPackageCandidates();
      return { ...(await saveCoverageCandidates("package", candidates)), postIds: [...postIds], videoIds: [...videoIds] };
    });
    const website = await step.run("sync-website", async () => {
      const candidates = await loadWebsiteCandidates();
      if (!candidates) return { status: "not_configured" as const, titles: [] as string[] };
      // A package that became a website post is already on the map as the package.
      const fromPackages = new Set(packages.postIds.map((id) => `website:${id}`));
      const kept = candidates.filter((candidate) => !fromPackages.has(candidate.sourceKey));
      return { ...(await saveCoverageCandidates("website", kept)), titles: kept.map((candidate) => normalizeStoryTitle(candidate.title)) };
    });
    // Videos that are already on the map as a package or a website post count once.
    // A YouTube failure keeps yesterday's videos and still lets the tagger run.
    const youtube = await step.run("sync-youtube", async () => {
      try {
        const candidates = await loadYoutubeCandidates({ videoIds: new Set(packages.videoIds), websiteTitles: new Set(website.titles) });
        return await saveCoverageCandidates("youtube", candidates);
      } catch (error) {
        console.error("Coverage: YouTube sync failed", error instanceof Error ? error.message : error);
        return { status: "failed" as const };
      }
    });
    const batches = [];
    for (let batch = 1; batch <= MAX_TAG_BATCHES; batch++) {
      const result = await step.run(`tag-${batch}`, () => tagCoverageBatch());
      batches.push(result);
      if (result.status !== "tagged") break;
    }
    return {
      packages: { ...packages, postIds: packages.postIds.length, videoIds: packages.videoIds.length },
      website: { ...website, titles: website.titles.length },
      youtube,
      batches
    };
  }
);
