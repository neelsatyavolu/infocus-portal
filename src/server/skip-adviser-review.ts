import { prisma } from "@/src/lib/prisma";
import { afterResponse } from "@/src/lib/after-response";
import { getProgramConfig, updateProgramConfig } from "@/src/server/program-settings";

/** Admin → Skip Stage 2: while on, packages go from Stage 1 straight to Stage 3. */
export async function getSkipAdviserReview() {
  return (await getProgramConfig()).skipAdviserReview;
}

/**
 * Turns Skip Stage 2 on or off. Turning it on moves every package waiting on the adviser to
 * Stage 3 and emails the executives about each. Turning it off moves nothing back.
 */
export async function setSkipAdviserReview(on: boolean) {
  const config = await updateProgramConfig({ skipAdviserReview: on });
  if (!on) return { skipAdviserReview: false, moved: 0 };

  const waiting = await prisma.packageApproval.findMany({
    where: { stage: "ADVISER_REVIEW" },
    select: { id: true, progressRowId: true }
  });
  if (waiting.length === 0) return { skipAdviserReview: config.skipAdviserReview, moved: 0 };

  // Only rows still at Stage 2 move, so a package the adviser just approved isn't touched.
  const moved = await prisma.packageApproval.updateMany({
    where: { id: { in: waiting.map((entry) => entry.id) }, stage: "ADVISER_REVIEW" },
    data: { stage: "EXECUTIVE_REVIEW" }
  });

  afterResponse("skipAdviserReview notify", async () => {
    const { notifyPackageReview } = await import("@/src/server/package-review-notify");
    for (const entry of waiting) {
      try {
        await notifyPackageReview({ progressRowId: entry.progressRowId, kind: "execs" });
      } catch (error) {
        console.error("notifyPackageReview failed", error);
      }
    }
  });

  return { skipAdviserReview: config.skipAdviserReview, moved: moved.count };
}
