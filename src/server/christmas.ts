import { CHRISTMAS_CONTEST, CHRISTMAS_GAME, christmasContestFor, isChristmasLeaderboardOpen } from "@/src/lib/christmas-board";
import { activeCycleNumberFor, ensurePackageProgressDefaults } from "@/src/server/package-progress-data";
import { loadSeasonContest, settleSeasonContest, type SeasonContestConfig } from "@/src/server/seasonal-contest";
import { giveSeasonPrize, loadSeasonPrizeChoosers, loadSeasonPrizeOptions } from "@/src/server/seasonal-prize";
import { loadSeasonReviewRows, setSeasonReviewFlag } from "@/src/server/seasonal-review";

/**
 * The Christmas leaderboard's contest, prize and review, on the shared seasonal code
 * (src/server/seasonal-*.ts). The prize goes to a group in the cycle running at the close: the
 * first cycle whose Final Cut was still open then (activeCycleNumberFor), not a hard-coded number.
 */

export async function christmasPrizeCycle(): Promise<number> {
  return activeCycleNumberFor(await ensurePackageProgressDefaults(), CHRISTMAS_CONTEST.closesAt);
}

export const CHRISTMAS_CONTEST_CONFIG: SeasonContestConfig<(typeof CHRISTMAS_GAME.kinds)[number]> = {
  game: CHRISTMAS_GAME,
  schedule: CHRISTMAS_CONTEST,
  contestFor: christmasContestFor,
  prizeCycle: christmasPrizeCycle,
  prizeReason: `Christmas leaderboard prize: first on the board at ${CHRISTMAS_CONTEST.closesLabel}. Pre-approved.`
};

export function settleChristmasContest(now = new Date()) {
  return settleSeasonContest(CHRISTMAS_CONTEST_CONFIG, now);
}

export function loadChristmasContest(now = new Date()) {
  return loadSeasonContest(CHRISTMAS_CONTEST_CONFIG, now);
}

export function loadChristmasPrizeChoosers(viewerId: string, admin: boolean, now = new Date()) {
  return loadSeasonPrizeChoosers(CHRISTMAS_CONTEST_CONFIG, viewerId, admin, now);
}

export async function loadChristmasPrizeOptions() {
  return loadSeasonPrizeOptions(await christmasPrizeCycle());
}

export function giveChristmasPrize(input: { winnerId: string; rowId: string; byUserId: string; admin: boolean; now?: Date }) {
  return giveSeasonPrize(CHRISTMAS_CONTEST_CONFIG, {
    ...input,
    reason: (name) =>
      `Christmas leaderboard prize from ${name}, first on the board at ${CHRISTMAS_CONTEST.closesLabel} (their own group had already turned in its Final Cut). Pre-approved.`
  });
}

export function loadChristmasReviewRows(now = new Date()) {
  return loadSeasonReviewRows(CHRISTMAS_GAME, isChristmasLeaderboardOpen(now), now);
}

export function setChristmasReviewFlag(input: { userId: string; flagged: boolean; by: string }, now = new Date()) {
  return setSeasonReviewFlag(CHRISTMAS_GAME, isChristmasLeaderboardOpen(now), input, now);
}
