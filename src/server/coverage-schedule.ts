import { inngest } from "@/src/lib/inngest";
import { storyTitleKeys } from "@/src/lib/coverage";
import {
  attachYoutubeVideos,
  dedupeSiteAndPackages,
  loadPackageCandidates,
  loadWebsiteCandidates,
  saveCoverageCandidates,
  savedStories,
  tagCoverageBatch
} from "@/src/server/coverage";
import { loadYoutubeCandidates } from "@/src/server/coverage-youtube";

/** Asks for a coverage sync now. */
export const COVERAGE_SYNC_EVENT = "coverage/sync.requested";

// 40 stories a batch: enough for the whole archive (about 1,050 stories) on the first run, a batch or two after.
const MAX_TAG_BATCHES = 30;

export const syncCoverageDaily = inngest.createFunction(
  { id: "coverage-sync-daily", singleton: { mode: "skip" }, retries: 2 },
  // 22:30 UTC, an hour before the ideas run, so its coverage gaps are fresh.
  [{ cron: "30 22 * * *" }, { event: COVERAGE_SYNC_EVENT }],
  async ({ step }) => {
    // Packages and website posts together, so a story that is both counts once.
    const site = await step.run("sync-packages-and-website", async () => {
      const { candidates, postIds, videoIds } = await loadPackageCandidates();
      const posts = await loadWebsiteCandidates();
      const kept = dedupeSiteAndPackages({ packages: candidates, posts: posts ?? [], postIds, videoIds });
      const packages = await saveCoverageCandidates("package", kept.packages);
      // Without the site, yesterday's posts stay.
      const website = posts ? await saveCoverageCandidates("website", kept.posts) : { status: "not_configured" as const };
      // YouTube dedupes against every package and post, including yesterday's posts when the site is down.
      const known = [...kept.packages, ...(posts ? kept.posts : await savedStories("website"))];
      return {
        packages,
        website,
        videoIds: [...videoIds, ...known.flatMap((story) => (story.videoId ? [story.videoId] : []))],
        titles: known.flatMap((story) => storyTitleKeys(story.title))
      };
    });
    // Videos that are already on the map as a package or a website post count once.
    // A YouTube failure keeps yesterday's videos and still lets the tagger run.
    const youtube = await step.run("sync-youtube", async () => {
      try {
        const { candidates, titleMatches } = await loadYoutubeCandidates({ videoIds: new Set(site.videoIds), websiteTitles: new Set(site.titles) });
        const saved = await saveCoverageCandidates("youtube", candidates);
        return { ...saved, videosAttached: await attachYoutubeVideos(titleMatches) };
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
    return { packages: site.packages, website: site.website, youtube, batches };
  }
);
