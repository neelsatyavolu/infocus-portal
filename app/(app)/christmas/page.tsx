import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Alert } from "@/components/kit/alert";
import { EmptyState } from "@/components/kit/empty-state";
import { PageHeader } from "@/components/page-header";
import { ChristmasBoard } from "@/components/christmas/christmas-board";
import { GiftSprite } from "@/components/christmas/sprites";
import { PrizePanel } from "@/components/thanksgiving/prize-panel";
import { ReviewPanel } from "@/components/thanksgiving/review-panel";
import { requireUserId, syncUserProfile } from "@/src/lib/auth";
import {
  CHRISTMAS_GAME,
  isChristmasBoardHidden,
  isChristmasLeaderboardOpen,
  seesChristmasBoard,
  type ChristmasContest
} from "@/src/lib/christmas-board";
import { getPlatformAccess } from "@/src/lib/platform-admin";
import { viewerPoints } from "@/src/lib/thanksgiving-board";
import { rankMove, viewerGapLine, type RankMove } from "@/src/lib/thanksgiving-standings";
import {
  christmasPrizeCycle,
  loadChristmasPrizeChoosers,
  loadChristmasPrizeOptions,
  loadChristmasReviewRows,
  settleChristmasContest
} from "@/src/server/christmas";
import { mayGrantExtensions } from "@/src/server/extension-requests";
import { getHolidayContests } from "@/src/server/holiday-contests";
import { seasonViewerFlag } from "@/src/server/seasonal-review";
import { loadSeasonBoard, loadSeasonPastRanks } from "@/src/server/seasonal-scores";
import { cycleNumberInSemester } from "@/src/lib/package-grades";

export const metadata: Metadata = { title: "Leaderboard" };

const PRIZE_ROUTE = "/api/christmas/prize";
const REVIEW_ROUTE = "/api/christmas/review";

/**
 * Christmas leaderboard: everyone's presents, gingerbread men, cocoa and shooting stars this
 * season (src/lib/christmas-board.ts), the same page as /thanksgiving. Open to everyone signed in
 * from the opening until the reveal (both set in Admin, events policy; 2026: Nov 28 to 8:00 AM Sat, Dec 12). While the board is dark everyone sees only
 * their own points except the super admin. After the reveal the page is gone, except for a winner
 * still picking a group for their prize, or an exec picking for them.
 */
export default async function ChristmasLeaderboardPage() {
  const userId = await requireUserId();
  const user = await syncUserProfile(userId);
  const access = await getPlatformAccess(user.email);
  const reviewer = mayGrantExtensions(access.role);
  const now = new Date();
  const contest = (await getHolidayContests()).christmas;
  if (!isChristmasLeaderboardOpen(now, contest)) return <PrizeOnlyPage userId={userId} reviewer={reviewer} now={now} contest={contest} />;
  const dark = isChristmasBoardHidden(now, contest);
  const hidden = !seesChristmasBoard(now, access.role, contest);
  await settleChristmasContest(now);
  const [board, flagged, review, choosers, cycle] = await Promise.all([
    loadSeasonBoard(CHRISTMAS_GAME, now),
    seasonViewerFlag(CHRISTMAS_GAME, userId, now),
    reviewer && !hidden ? loadChristmasReviewRows(now) : null,
    loadChristmasPrizeChoosers(userId, reviewer, now),
    christmasPrizeCycle(contest)
  ]);
  const options = choosers.length > 0 ? await loadChristmasPrizeOptions() : [];
  const pastRanks = hidden ? new Map<string, number>() : await loadSeasonPastRanks(CHRISTMAS_GAME, board.rows, now);
  const moves: Record<string, RankMove> = Object.fromEntries(
    board.rows.map((row) => [row.userId, rankMove(row.rank, pastRanks.get(row.userId))])
  );
  const gapLine = flagged || hidden ? null : viewerGapLine(board.rows, userId, "shooting stars");

  return (
    <div className="route-enter mx-auto max-w-[68rem] space-y-6">
      <PageHeader
        eyebrow={`Christmas ${board.year}`}
        title="Leaderboard"
        size="display"
        description={gapLine ?? undefined}
      />
      <details className="border border-border bg-card px-5">
        <summary className="cursor-pointer py-4 text-sm font-medium">How to earn points</summary>
        <p className="max-w-[70ch] pb-5 text-sm leading-relaxed text-[var(--ink-text)]">
          {`Catch falling presents, chase the gingerbread man, sip the cocoa and catch a shooting star. Everything counts one point, a shooting star counts five. First at ${contest.closesLabel} wins a pre-approved extension day for their Cycle ${cycleNumberInSemester(cycle)} group.`}
        </p>
      </details>
      <PrizePanel
        choosers={choosers}
        options={options}
        viewerId={userId}
        season={{ endpoint: PRIZE_ROUTE, prizeDays: contest.prizeDays, cycle }}
      />
      {flagged ? (
        <Alert tone="warning" title="You're disqualified for now">
          Some of your catches looked automated, so you can&apos;t place or win while an exec checks them.
          You can keep playing; if it&apos;s all you, they&apos;ll restore you with everything you caught.
        </Alert>
      ) : null}
      {dark && !hidden ? (
        <Alert tone="info" title="Only you can see the board right now">
          Until the reveal at {contest.revealLabel}, everyone else, execs included, sees only their own points.
        </Alert>
      ) : null}
      {hidden ? (
        <section aria-label="Your points" className="rounded-lg border border-border bg-card p-4 sm:p-5">
          <p className="text-sm text-muted-foreground">Your points</p>
          <p className="font-mono-broadcast text-[40px] font-medium leading-none tabular-nums text-foreground">
            {viewerPoints(board, userId)}
          </p>
          <p className="mt-3 text-sm text-[var(--ink-text)]">
            The standings are hidden until the winner is revealed at {contest.revealLabel}.
          </p>
        </section>
      ) : board.rows.length > 0 || board.disqualified.length > 0 ? (
        <section aria-label="Leaderboard">
          <ChristmasBoard rows={board.rows} disqualified={board.disqualified} viewerId={userId} moves={moves} />
        </section>
      ) : (
        <EmptyState
          icon={
            <span className="inline-flex h-10 w-10 [&>svg]:h-full [&>svg]:w-full">
              <GiftSprite variant={1} />
            </span>
          }
          title="Nobody's on the board yet"
          description="Catch a falling present and you're first."
        />
      )}
      {review ? <ReviewPanel initialRows={review} endpoint={REVIEW_ROUTE} /> : null}
    </div>
  );
}

async function PrizeOnlyPage({ userId, reviewer, now, contest }: { userId: string; reviewer: boolean; now: Date; contest: ChristmasContest }) {
  await settleChristmasContest(now);
  const choosers = await loadChristmasPrizeChoosers(userId, reviewer, now);
  if (choosers.length === 0) redirect("/dashboard");
  const [options, cycle] = await Promise.all([loadChristmasPrizeOptions(), christmasPrizeCycle(contest)]);
  return (
    <div className="route-enter mx-auto max-w-[68rem] space-y-6">
      <PageHeader eyebrow={`Christmas ${contest.year}`} title="Leaderboard prize" />
      <PrizePanel
        choosers={choosers}
        options={options}
        viewerId={userId}
        season={{ endpoint: PRIZE_ROUTE, prizeDays: contest.prizeDays, cycle }}
      />
    </div>
  );
}
