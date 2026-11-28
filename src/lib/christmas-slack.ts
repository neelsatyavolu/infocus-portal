import { CHRISTMAS_CONTEST, christmasContestFor } from "@/src/lib/christmas-board";

/**
 * The Christmas leaderboard's top five in Slack #announcements: every 3 days at noon Pacific
 * (Dec 1, 4, 7 and 10), then at the reveal (8:00 AM Sat, Dec 12) the winner with the final top five
 * (src/server/christmas-slack.ts, scheduled in src/server/inngest-functions.ts). Nothing is posted
 * when the season opens.
 */

/** How long after the reveal its post may still go out (a late or retried run). */
const FINAL_POST_GRACE_MS = 60 * 60_000;

/** "standings" while the board is public, "final" for the reveal post, else null (also in a year with no contest). */
export function christmasSlackPostKind(now: Date): "standings" | "final" | null {
  if (!christmasContestFor(now)) return null;
  const time = now.getTime();
  if (time >= CHRISTMAS_CONTEST.opensAt.getTime() && time < CHRISTMAS_CONTEST.hiddenFrom.getTime()) return "standings";
  const reveal = CHRISTMAS_CONTEST.revealAt.getTime();
  return time >= reveal && time <= reveal + FINAL_POST_GRACE_MS ? "final" : null;
}

export function christmasSlackText(input: { kind: "standings" | "final"; boardUrl: string }) {
  const heading = input.kind === "final" ? "*Christmas leaderboard: the winner*" : "*Christmas leaderboard*";
  return [heading, `<${input.boardUrl}|See the whole board>`].join("\n");
}

export function christmasSlackFileName(now: Date) {
  return `christmas-leaderboard-${now.toISOString().slice(0, 13).replace("T", "-")}.png`;
}
