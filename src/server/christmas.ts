import { CHRISTMAS_GAME, christmasContestFor, isChristmasLeaderboardOpen, type ChristmasContest } from "@/src/lib/christmas-board";
import { getHolidayContests } from "@/src/server/holiday-contests";
import { activeCycleNumberFor, ensurePackageProgressDefaults } from "@/src/server/package-progress-data";
import { loadSeasonContest, settleSeasonContest, type SeasonContestConfig } from "@/src/server/seasonal-contest";
import { giveSeasonPrize, loadSeasonPrizeChoosers, loadSeasonPrizeOptions } from "@/src/server/seasonal-prize";
import { loadSeasonReviewRows, setSeasonReviewFlag } from "@/src/server/seasonal-review";

/**
 * The Christmas leaderboard's contest, prize and review, on the shared seasonal code
 * (src/server/seasonal-*.ts). The contest's dates come from Admin (events policy,
 * contests.christmas). The prize goes to a group in the cycle running at the close: the first
 * cycle whose Final Cut was still open then (activeCycleNumberFor), not a hard-coded number.
 */

async function christmasContest(): Promise<ChristmasContest> {
  return (await getHolidayContests()).christmas;
}

export async function christmasPrizeCycle(contest?: ChristmasContest): Promise<number> {
  const closesAt = (contest ?? (await christmasContest())).closesAt;
  return activeCycleNumberFor(await ensurePackageProgressDefaults(), closesAt);
}

/** The shared seasonal contest config for the configured Christmas contest. */
export async function christmasContestConfig(): Promise<SeasonContestConfig<(typeof CHRISTMAS_GAME.kinds)[number]>> {
  const contest = await christmasContest();
  return {
    game: CHRISTMAS_GAME,
    schedule: contest,
    contestFor: (now) => christmasContestFor(now, contest),
    prizeCycle: () => christmasPrizeCycle(contest),
    prizeReason: `Christmas leaderboard prize: first on the board at ${contest.closesLabel}. Pre-approved.`
  };
}

export async function settleChristmasContest(now = new Date()) {
  return settleSeasonContest(await christmasContestConfig(), now);
}

export async function loadChristmasContest(now = new Date()) {
  return loadSeasonContest(await christmasContestConfig(), now);
}

export async function loadChristmasPrizeChoosers(viewerId: string, admin: boolean, now = new Date()) {
  return loadSeasonPrizeChoosers(await christmasContestConfig(), viewerId, admin, now);
}

export async function loadChristmasPrizeOptions() {
  return loadSeasonPrizeOptions(await christmasPrizeCycle());
}

export async function giveChristmasPrize(input: { winnerId: string; rowId: string; byUserId: string; admin: boolean; now?: Date }) {
  const config = await christmasContestConfig();
  return giveSeasonPrize(config, {
    ...input,
    reason: (name) =>
      `Christmas leaderboard prize from ${name}, first on the board at ${config.schedule.closesLabel} (their own group had already turned in its Final Cut). Pre-approved.`
  });
}

export async function loadChristmasReviewRows(now = new Date()) {
  return loadSeasonReviewRows(CHRISTMAS_GAME, isChristmasLeaderboardOpen(now, await christmasContest()), now);
}

export async function setChristmasReviewFlag(input: { userId: string; flagged: boolean; by: string }, now = new Date()) {
  return setSeasonReviewFlag(CHRISTMAS_GAME, isChristmasLeaderboardOpen(now, await christmasContest()), input, now);
}
