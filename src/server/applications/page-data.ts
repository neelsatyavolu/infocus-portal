import { notFound, redirect } from "next/navigation";
import { getApplicationsViewer, viewerForRound } from "@/src/server/applications/access";
import { getApplicationDetail, getRoundOverview } from "@/src/server/applications/review";

/** Reviewer pages: non-reviewers go back to the applicant home; unknown ids 404. */
async function reviewerOrRedirect() {
  const viewer = await getApplicationsViewer();
  if (!viewer.isReviewer) redirect("/applications" as never);
  return viewer;
}

/** A reviewer who wasn't an exec when the round was created gets a 404, as if it didn't exist. */
export async function roundReviewerOrNotFound(roundId: string) {
  const viewer = await viewerForRound(await reviewerOrRedirect(), roundId).catch(notFoundOn404);
  if (!viewer.isReviewer) notFound();
  return viewer;
}

function notFoundOn404(error: unknown): never {
  if (error instanceof Error && error.message === "NOT_FOUND") notFound();
  throw error;
}

export async function loadRoundOverview(roundId: string) {
  const viewer = await roundReviewerOrNotFound(roundId);
  return getRoundOverview(viewer, roundId).catch(notFoundOn404);
}

export async function loadApplicationDetail(roundId: string, applicationId: string) {
  const viewer = await roundReviewerOrNotFound(roundId);
  return getApplicationDetail(viewer, roundId, applicationId).catch(notFoundOn404);
}
