"use client";

import Link from "next/link";
import { Fragment, useCallback, useEffect, useState } from "react";
import { isChristmasLeaderboardOpen } from "@/src/lib/christmas-board";
import { inFinalHourOf } from "@/src/lib/seasonal-contest";
import { formatCountdown } from "@/src/lib/thanksgiving-standings";
import { cn } from "@/src/lib/utils";
import { Reveal } from "@/components/kit/motion";
import { usePoll } from "@/components/thanksgiving/contest-countdown";
import { useHolidayContests } from "@/components/use-holiday-contests";
import { TreeStarSprite } from "./sprites";

const SECOND_MS = 1_000;
/** A sleeping laptop can stretch a long timer, so the final hour is checked at least hourly. */
const MAX_WAIT_MS = 60 * 60_000;

/** Only while the Christmas board is open: no strip, timers or polling the rest of the year. */
export function ChristmasCountdown() {
  const contest = useHolidayContests().christmas;
  return isChristmasLeaderboardOpen(new Date(), contest) ? <ChristmasCountdownStrip /> : null;
}

/**
 * The Christmas contest's dark final hour (2026: 11 PM to 11:59 PM Fri, Dec 11; set in Admin): a strip under the top
 * bar counting down to the close, with the viewer's own points (nobody sees the standings then).
 * Shows nothing the rest of the time. Christmas has no harvest hour.
 */
function ChristmasCountdownStrip() {
  const [now, setNow] = useState(() => Date.now());
  const [mine, setMine] = useState<string | null>(null);
  const contest = useHolidayContests().christmas;
  const finalHour = inFinalHourOf(contest, now);

  // Every second in the final hour, otherwise asleep until it starts.
  useEffect(() => {
    if (finalHour) {
      const id = window.setInterval(() => setNow(Date.now()), SECOND_MS);
      return () => window.clearInterval(id);
    }
    const wait = contest.hiddenFrom.getTime() - Date.now();
    if (wait <= 0) return;
    const id = window.setTimeout(() => setNow(Date.now()), Math.min(wait, MAX_WAIT_MS));
    return () => window.clearTimeout(id);
  }, [finalHour, now, contest]);

  const checkPoints = useCallback(async () => {
    try {
      const response = await fetch("/api/christmas", { cache: "no-store" });
      if (!response.ok) return;
      const board = ((await response.json()) as { data?: { viewerTotal: number } }).data;
      if (board) setMine(`You have ${board.viewerTotal} ${board.viewerTotal === 1 ? "point" : "points"}`);
    } catch {
      // Offline: the strip keeps counting down without the points.
    }
  }, []);

  usePoll(finalHour, checkPoints);

  const parts = ["Final hour", `${formatCountdown(Math.max(0, contest.closesAt.getTime() - now))} left`, "The board is dark", mine];

  return (
    // No live region: it ticks every second. The room on top is for the garland, which hangs over it.
    <Reveal open={finalHour} className="bg-well">
      <Link
        href="/christmas"
        className={cn(
          "mx-auto flex min-h-9 max-w-[80rem] flex-wrap items-center justify-center gap-x-2 gap-y-0.5 px-4 pb-1.5 pt-6 text-center text-sm text-foreground md:px-6",
          "hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        )}
      >
        <span className="inline-flex h-4 w-4 shrink-0 [&>svg]:h-full [&>svg]:w-full">
          <TreeStarSprite />
        </span>
        {parts.filter(Boolean).map((part, index) => (
          <Fragment key={index}>
            {/* Phones: always two lines, so a line never starts with a dot. */}
            {index === 2 ? <span aria-hidden className="h-0 basis-full sm:hidden" /> : null}
            <span
              className={cn(index === 0 ? "font-medium" : "", index > 0 && "before:mr-2 before:text-muted-foreground before:content-['·']", index === 2 && "max-sm:before:hidden")}
            >
              {index === 1 ? <span className="font-mono-broadcast tabular-nums">{part}</span> : part}
            </span>
          </Fragment>
        ))}
      </Link>
    </Reveal>
  );
}
