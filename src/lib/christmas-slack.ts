import { CHRISTMAS_CONTEST, christmasContestFor } from "@/src/lib/christmas-board";

/**
 * The Christmas leaderboard's top five in Slack #announcements: once a day at noon Pacific from
 * Nov 29 through Dec 11, and at 9 PM on Dec 11 (the last before the board goes dark at 11 PM),
 * then at the reveal (8:00 AM Sat, Dec 12) the winner with the final top five
 * (src/server/christmas-slack.ts, scheduled in src/server/inngest-functions.ts). Fewer posts than
 * Thanksgiving's five-day contest, since this one runs two weeks.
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
