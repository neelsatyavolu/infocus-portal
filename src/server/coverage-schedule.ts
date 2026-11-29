import { inngest } from "@/src/lib/inngest";
import { loadPackageCandidates, loadWebsiteCandidates, saveCoverageCandidates, tagCoverageBatch } from "@/src/server/coverage";

/** Asks for a coverage sync now. */
export const COVERAGE_SYNC_EVENT = "coverage/sync.requested";

// 40 stories a batch: enough for the whole website archive on the first run, a batch or two after.
const MAX_TAG_BATCHES = 15;

export const syncCoverageDaily = inngest.createFunction(
  { id: "coverage-sync-daily", singleton: { mode: "skip" }, retries: 2 },
  // 22:30 UTC, an hour before the ideas run, so its coverage gaps are fresh.
  [{ cron: "30 22 * * *" }, { event: COVERAGE_SYNC_EVENT }],
  async ({ step }) => {
    const packages = await step.run("sync-packages", async () => {
      const { candidates, postIds } = await loadPackageCandidates();
      return { ...(await saveCoverageCandidates("package", candidates)), postIds: [...postIds] };
    });
    const website = await step.run("sync-website", async () => {
      const candidates = await loadWebsiteCandidates();
      if (!candidates) return { status: "not_configured" as const };
      // A package that became a website post is already on the map as the package.
      const fromPackages = new Set(packages.postIds.map((id) => `website:${id}`));
      return saveCoverageCandidates("website", candidates.filter((candidate) => !fromPackages.has(candidate.sourceKey)));
    });
    const batches = [];
    for (let batch = 1; batch <= MAX_TAG_BATCHES; batch++) {
      const result = await step.run(`tag-${batch}`, () => tagCoverageBatch());
      batches.push(result);
      if (result.status !== "tagged") break;
    }
    return { packages: { ...packages, postIds: packages.postIds.length }, website, batches };
  }
);
