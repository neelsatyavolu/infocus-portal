import { CHRISTMAS_CONTEST, christmasContestFor, type ChristmasContest } from "@/src/lib/christmas-board";
import { pacificDateKey, pacificWallTimeToUtc } from "@/src/lib/meetings/schedule";

/**
 * The Christmas leaderboard's top five in Slack #announcements: every 3 days at noon Pacific
 * (Dec 1, 4, 7 and 10), then at the reveal (8:00 AM Sat, Dec 12) the winner with the final top five
 * (src/server/christmas-slack.ts, scheduled in src/server/inngest-functions.ts). Nothing is posted
 * when the season opens.
 */

/** How long after the reveal its post may still go out (a late or retried run). */
const FINAL_POST_GRACE_MS = 60 * 60_000;

/** "standings" while the board is public, "final" for the reveal post, else null (also in a year with no contest). */
export function christmasSlackPostKind(now: Date, contest: ChristmasContest = CHRISTMAS_CONTEST): "standings" | "final" | null {
  if (!christmasContestFor(now, contest)) return null;
  const time = now.getTime();
  if (time >= contest.opensAt.getTime() && time < contest.hiddenFrom.getTime()) return "standings";
  const reveal = contest.revealAt.getTime();
  return time >= reveal && time <= reveal + FINAL_POST_GRACE_MS ? "final" : null;
}

/** Standings posts: noon Pacific on the day before the close and every 3 days before that, four in all (2026: Dec 1, 4, 7, 10). */
const STANDINGS_POSTS = 4;
const STANDINGS_EVERY_DAYS = 3;

/**
 * Every post time of the contest, in order: the standings posts after the opening, then the
 * reveal. The Inngest job (src/server/inngest-functions.ts) runs once a day and posts at the ones
 * that fall on that day.
 */
export function christmasSlackPostTimes(contest: ChristmasContest = CHRISTMAS_CONTEST): Date[] {
  const [year, month, day] = pacificDateKey(contest.closesAt).split("-").map(Number);
  const times: Date[] = [];
  for (let post = STANDINGS_POSTS - 1; post >= 0; post -= 1) {
    const key = new Date(Date.UTC(year, month - 1, day - 1 - post * STANDINGS_EVERY_DAYS)).toISOString().slice(0, 10);
    const at = pacificWallTimeToUtc(key, 12, 0);
    if (at.getTime() > contest.opensAt.getTime() && at.getTime() < contest.hiddenFrom.getTime()) times.push(at);
  }
  return [...times, contest.revealAt];
}

export function christmasSlackText(input: { kind: "standings" | "final"; boardUrl: string }) {
  const heading = input.kind === "final" ? "*Christmas leaderboard: the winner*" : "*Christmas leaderboard*";
  return [heading, `<${input.boardUrl}|See the whole board>`].join("\n");
}

export function christmasSlackFileName(now: Date) {
  return `christmas-leaderboard-${now.toISOString().slice(0, 13).replace("T", "-")}.png`;
}
