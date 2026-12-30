"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { whenPageReady } from "@/components/season-notice";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useHolidayContests } from "@/components/use-holiday-contests";
import { isChristmasLeaderboardOpen, type ChristmasRankedEntry } from "@/src/lib/christmas-board";
import { cn } from "@/src/lib/utils";
import { ChristmasBoard } from "./christmas-board";
import { christmasTally } from "./christmas-tally";
import { CocoaSprite, GiftSprite, GingerbreadSprite } from "./sprites";

const SEEN_KEY = "infocus-christmas-contest-seen";
const TOP = 5;

type Board = {
  year: number;
  rows: ChristmasRankedEntry[];
  hidden: boolean;
  viewerId: string;
  viewerTotal: number;
};

function alreadySeen(year: number): boolean {
  try {
    return window.localStorage.getItem(SEEN_KEY) === String(year);
  } catch {
    return true;
  }
}

function markSeen(year: number) {
  try {
    window.localStorage.setItem(SEEN_KEY, String(year));
  } catch {
    // Storage blocked: alreadySeen() says yes, so it never repeats.
  }
}

async function fetchBoard(): Promise<Board | null> {
  const response = await fetch("/api/christmas", { cache: "no-store" });
  if (!response.ok) return null;
  return ((await response.json()) as { data?: Board }).data ?? null;
}

/**
 * Once per browser: the top of the Christmas leaderboard, where this person stands and the
 * prize, with a link to the whole board. Waits for the welcome to close (`ready`).
 */
export function ChristmasLeaderboardPopup({ ready }: { ready: boolean }) {
  const [board, setBoard] = useState<Board | null>(null);
  const [open, setOpen] = useState(false);
  const contest = useHolidayContests().christmas;

  useEffect(() => {
    if (!ready || alreadySeen(contest.year) || !isChristmasLeaderboardOpen(new Date(), contest)) return;
    let cancelled = false;
    let cancelOpen = () => {};
    void (async () => {
      await christmasTally.carryOverOnce();
      await christmasTally.flush();
      const loaded = await fetchBoard().catch(() => null);
      if (cancelled || !loaded || loaded.year !== contest.year) return;
      setBoard(loaded);
      cancelOpen = whenPageReady(() => setOpen(true));
    })();
    return () => {
      cancelled = true;
      cancelOpen();
    };
  }, [ready, contest]);

  function close() {
    markSeen(contest.year);
    setOpen(false);
  }

  if (!board) return null;
  const mine = board.rows.find((row) => row.userId === board.viewerId) ?? null;
  const top = board.rows.slice(0, TOP);
  const standing = board.hidden
    ? `The standings are hidden for now. You have ${board.viewerTotal} ${board.viewerTotal === 1 ? "point" : "points"}.`
    : mine
      ? `You're #${mine.rank} of ${board.rows.length} with ${mine.total}. First at ${contest.closesLabel} wins an extension day.`
      : `You're not on it yet. One present gets you there. First at ${contest.closesLabel} wins an extension day.`;

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? setOpen(true) : close())}>
      <DialogContent className="max-w-lg" hideClose>
        <div className="xm-welcome-art" aria-hidden>
          <GiftSprite variant={2} />
          <GingerbreadSprite />
          <CocoaSprite />
        </div>
        <DialogHeader className="pr-0">
          <DialogTitle className="text-xl">The Christmas leaderboard</DialogTitle>
          <DialogDescription>{standing}</DialogDescription>
        </DialogHeader>
        {board.hidden ? null : top.length > 0 ? (
          <ChristmasBoard rows={top} viewerId={board.viewerId} compact />
        ) : (
          <p className="text-sm text-muted-foreground">Nobody&apos;s on the board yet. Be the first.</p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={close} className="w-full sm:w-auto">
            Back to work
          </Button>
          <Link href="/christmas" onClick={close} className={cn(buttonVariants({ variant: "default" }), "w-full sm:w-auto")}>
            See the whole board
          </Link>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
