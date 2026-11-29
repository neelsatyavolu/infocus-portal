import { inngest } from "@/src/lib/inngest";
import {
  LEAN_CHECK_EVENT,
  failLeanRun,
  finishLeanRun,
  readLeanStory,
  screenLeanBatch,
  setLeanRunProgress,
  storiesToRead
} from "@/src/server/coverage-lean";
import { prisma } from "@/src/lib/prisma";

// About 1,000 stories in two school years at most; 40 a batch.
const MAX_SCREEN_BATCHES = 30;

type LeanEvent = { data: { runId: string } };

/**
 * The on-demand political-lean check (src/server/coverage-lean.ts). One at a time: a second
 * request while one runs gets the running one (startLeanRun).
 */
export const coverageLeanCheck = inngest.createFunction(
  {
    id: "coverage-lean-check",
    concurrency: 1,
    retries: 2,
    onFailure: async ({ event, error }) => {
      const runId = (event.data.event as LeanEvent).data.runId;
      if (runId) await failLeanRun(runId, error.message || "The check failed.");
    }
  },
  { event: LEAN_CHECK_EVENT },
  async ({ event, step }) => {
    const { runId } = (event as LeanEvent).data;
    const windowStart = await step.run("window", async () => {
      const run = await prisma.coverageLeanRun.findUniqueOrThrow({ where: { id: runId }, select: { windowStart: true } });
      return run.windowStart.toISOString();
    });
    const start = new Date(windowStart);

    let screened = 0;
    for (let batch = 1; batch <= MAX_SCREEN_BATCHES; batch++) {
      const count = await step.run(`screen-${batch}`, async () => {
        await setLeanRunProgress(runId, `Sorting stories by topic (${screened} so far)`);
        return screenLeanBatch(start);
      });
      screened += count;
      if (count === 0) break;
    }

    const toRead = await step.run("plan", () => storiesToRead(start));
    for (const [index, storyId] of toRead.entries()) {
      await step.run(`read-${storyId}`, async () => {
        await setLeanRunProgress(runId, `Reading story ${index + 1} of ${toRead.length}`);
        return readLeanStory(storyId);
      });
    }

    return step.run("report", () => finishLeanRun(runId));
  }
);
