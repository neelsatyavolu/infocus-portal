/**
 * Grading session (execs-only meetings): which Final Cuts still need scores, and which package
 * comes before or after the one on screen. Pure, so the server and the call share it.
 */

export type GradingScore = { graderUserId: string; memberUserId: string | null };

/** A grader is done with a package once they scored every member (or left a legacy group score). */
export function graderFinished(graderUserId: string, memberIds: readonly string[], scores: readonly GradingScore[]) {
  const mine = scores.filter((score) => score.graderUserId === graderUserId);
  if (mine.some((score) => score.memberUserId === null)) return true;
  const scored = new Set(mine.map((score) => score.memberUserId));
  return memberIds.length > 0 && memberIds.every((id) => scored.has(id));
}

/**
 * How far the required graders are on one package. `pending` while any of them is not done.
 * With no required graders listed, a package is pending until someone scores it.
 */
export function gradingProgress(input: {
  graderIds: readonly string[];
  memberIds: readonly string[];
  scores: readonly GradingScore[];
  viewerUserId: string;
}) {
  const { graderIds, memberIds, scores, viewerUserId } = input;
  const done = graderIds.filter((id) => graderFinished(id, memberIds, scores)).length;
  const pending = memberIds.length > 0 && (graderIds.length > 0 ? done < graderIds.length : scores.length === 0);
  return { done, total: graderIds.length, pending, mineDone: graderFinished(viewerUserId, memberIds, scores) };
}

export type GradingPosition = { cycleNumber: number; rowOrder: number };

function compare(a: GradingPosition, b: GradingPosition) {
  return a.cycleNumber - b.cycleNumber || a.rowOrder - b.rowOrder;
}

/**
 * The queue item after (or before) `current`, by cycle then roster order. The package on screen
 * may have left the queue (everyone finished it), so this compares positions, not indexes.
 */
export function stepInQueue<T extends GradingPosition>(queue: readonly T[], current: GradingPosition, direction: 1 | -1): T | null {
  const sorted = [...queue].sort(compare);
  if (direction === 1) return sorted.find((item) => compare(item, current) > 0) ?? null;
  return [...sorted].reverse().find((item) => compare(item, current) < 0) ?? null;
}
