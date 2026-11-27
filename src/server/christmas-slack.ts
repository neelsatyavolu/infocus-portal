import { CLASS_BOARD_TIME_ZONE } from "@/src/lib/class-board";
import { CHRISTMAS_CONTEST, CHRISTMAS_GAME, christmasBreakdown } from "@/src/lib/christmas-board";
import { christmasSlackFileName, christmasSlackPostKind, christmasSlackText } from "@/src/lib/christmas-slack";
import { mainAppOrigin } from "@/src/lib/hosts";
import { slackBotToken, SLACK_ANNOUNCEMENTS_CHANNEL_DEFAULT } from "@/src/lib/slack-api";
import type { ContestResult, PrizeStatus } from "@/src/lib/thanksgiving-board";
import { christmasPrizeCycle, loadChristmasContest, settleChristmasContest } from "@/src/server/christmas";
import { loadSeasonBoard, loadSeasonBoardAt } from "@/src/server/seasonal-scores";
import { ensureSlackChannelJoined } from "@/src/server/slack-history";
import { uploadFileToSlack } from "@/src/server/slack-upload";
import { renderLeaderboardSlackImage, type LeaderboardImageTheme } from "@/src/server/thanksgiving-slack-image";

const TOP = 5;

/** The Christmas colors (app/globals.css `:root.christmas`). */
const CHRISTMAS_IMAGE_THEME: LeaderboardImageTheme = {
  heading: "CHRISTMAS LEADERBOARD",
  wordmarkPath: "christmas/brand-wordmark-white.png",
  accent: "#E8C15A",
  accentWash: "rgba(232,193,90,0.10)",
  dot: "#D42B2B",
  bar: "#23A05C"
};

function imageStamp(now: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: CLASS_BOARD_TIME_ZONE,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).formatToParts(now);
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("weekday")} ${part("month")} ${part("day")} · ${part("hour")}:${part("minute")} ${part("dayPeriod")}`.toUpperCase();
}

const DAYS = CHRISTMAS_CONTEST.prizeDays === 1 ? "an extension day" : `${CHRISTMAS_CONTEST.prizeDays} extension days`;

function prizeLine(name: string, prize: PrizeStatus, cycle: number) {
  switch (prize.kind) {
    case "own-group":
      return `${name} wins ${DAYS} for their Cycle ${cycle} group.`;
    case "choosing":
      return `${name} wins ${DAYS} to give to a Cycle ${cycle} group still working.`;
    case "gifted":
      return `${name} gave ${DAYS} to ${prize.to}.`;
    case "no-group":
      return `${name} wins ${DAYS}.`;
  }
}

export function christmasTitle(kind: "standings" | "final", result: ContestResult | null) {
  if (kind === "standings") return "Top 5";
  if (!result || result.winners.length === 0) return "Final standings";
  return `${result.winners.map((winner) => winner.name).join(" and ")} ${result.winners.length > 1 ? "win" : "wins"}!`;
}

export function christmasFooter(kind: "standings" | "final", result: ContestResult | null, cycle: number) {
  if (kind === "final") {
    if (!result || result.winners.length === 0) return "The contest is closed. Thanks for playing!";
    return result.winners.map((winner) => prizeLine(winner.name, winner.prize, cycle)).join(" ");
  }
  return `First at ${CHRISTMAS_CONTEST.closesLabel} wins ${DAYS} for a Cycle ${cycle} group.`;
}

/**
 * Posts the Christmas leaderboard's top five to Slack #announcements as a picture
 * (src/lib/christmas-slack.ts has the schedule), or at the reveal the winner with the final top
 * five, revealing (and granting the prize) first. Skips while dark, outside the schedule, or with
 * nobody on the board.
 */
export async function runChristmasSlackPost(now = new Date()) {
  const token = slackBotToken();
  if (!token) return { posted: false, reason: "Slack not configured" };
  const kind = christmasSlackPostKind(now);
  if (!kind) return { posted: false, reason: "no post now" };

  if (kind === "final") await settleChristmasContest(now);
  const [board, result, cycle] = await Promise.all([
    loadSeasonBoard(CHRISTMAS_GAME, now),
    kind === "final" ? loadChristmasContest(now) : null,
    christmasPrizeCycle()
  ]);
  // The reveal shows the board as it stood at the close, not what was caught overnight.
  const ranked = kind === "final" ? await loadSeasonBoardAt(CHRISTMAS_GAME, board.rows, CHRISTMAS_CONTEST.closesAt) : board.rows;
  const rows = ranked.slice(0, TOP);
  if (rows.length === 0) return { posted: false, reason: "nobody on the board" };

  const image = await renderLeaderboardSlackImage({
    rows: rows.map((row) => ({ ...row, detail: christmasBreakdown(row) })),
    title: christmasTitle(kind, result),
    stamp: imageStamp(now),
    footer: christmasFooter(kind, result, cycle),
    theme: CHRISTMAS_IMAGE_THEME
  });
  const channel = process.env.SLACK_ANNOUNCEMENTS_CHANNEL?.trim() || SLACK_ANNOUNCEMENTS_CHANNEL_DEFAULT;
  await ensureSlackChannelJoined(token, channel);
  await uploadFileToSlack({
    token,
    channel,
    fileName: christmasSlackFileName(now),
    contentType: "image/png",
    bytes: image,
    text: christmasSlackText({ kind, boardUrl: `${mainAppOrigin().replace(/\/+$/, "")}/christmas` })
  });
  return { posted: true, kind, count: rows.length };
}
