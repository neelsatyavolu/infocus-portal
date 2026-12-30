"use client";

import Link from "next/link";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { whenNoDialog } from "@/components/season-notice";
import { Reveal } from "@/components/kit/motion";
import { useHolidayContests } from "@/components/use-holiday-contests";
import { isLeaderboardOpen, type HarvestContest } from "@/src/lib/thanksgiving-board";
import { inHarvestHourWindow } from "@/src/lib/thanksgiving-harvest-hour";
import { formatCountdown, inFinalHour } from "@/src/lib/thanksgiving-standings";
import { cn } from "@/src/lib/utils";
import { LeafSprite } from "./sprites";

const POLL_MS = 60_000;
const SECOND_MS = 1_000;
/** A sleeping laptop can stretch a long timer, so the next window is checked at least hourly. */
const MAX_WAIT_MS = 60 * 60_000;

/** The next moment this strip might have something to show (a window opening), or null after the last. */
function nextWake(now: number, contest: HarvestContest): number | null {
  const starts = [contest.harvestHourWindow.from.getTime(), contest.hiddenFrom.getTime()];
  const upcoming = starts.filter((start) => start > now);
  return upcoming.length > 0 ? Math.min(...upcoming) : null;
}

async function fetchJson<T>(url: string): Promise<T | null> {
  try {
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) return null;
    return ((await response.json()) as { data?: T }).data ?? null;
  } catch {
    return null;
  }
}

/** Runs `run` now and every POLL_MS while `active`, skipping a hidden tab. */
export function usePoll(active: boolean, run: () => void) {
  useEffect(() => {
    if (!active) return;
    run();
    const id = window.setInterval(() => {
      if (!document.hidden) run();
    }, POLL_MS);
    return () => window.clearInterval(id);
  }, [active, run]);
}

/** Only while a contest runs (isLeaderboardOpen): no strip, timers or polling in any other year. */
export function ContestCountdown() {
  const { thanksgiving } = useHolidayContests();
  return isLeaderboardOpen(new Date(), thanksgiving) ? <ContestCountdownStrip contest={thanksgiving} /> : null;
}

/**
 * A strip under the top bar for the contest's big moments: harvest hour (everything counts double;
 * the server only reveals it once it has started) and the dark final hour before the close, with
 * the viewer's own points (nobody sees the standings then). Shows nothing the rest of the time.
 */
function ContestCountdownStrip({ contest }: { contest: HarvestContest }) {
  const [now, setNow] = useState(() => Date.now());
  const [hourEndsAt, setHourEndsAt] = useState<number | null>(null);
  const [mine, setMine] = useState<string | null>(null);

  const harvestWindow = inHarvestHourWindow(now, contest.harvestHourWindow);
  const finalHour = inFinalHour(now, contest);
  const harvestLive = hourEndsAt !== null && now < hourEndsAt;

  // The clock: every second inside a window, otherwise asleep until the next one opens.
  useEffect(() => {
    if (harvestWindow || finalHour) {
      const id = window.setInterval(() => setNow(Date.now()), SECOND_MS);
      return () => window.clearInterval(id);
    }
    const wake = nextWake(Date.now(), contest);
    if (wake === null) return;
    const id = window.setTimeout(() => setNow(Date.now()), Math.min(wake - Date.now(), MAX_WAIT_MS));
    return () => window.clearTimeout(id);
  }, [harvestWindow, finalHour, now, contest]);

  const announced = useRef(false);
  const cancelNotice = useRef<(() => void) | null>(null);
  useEffect(() => () => cancelNotice.current?.(), []);
  const checkHour = useCallback(async () => {
    const status = await fetchJson<{ harvestHour: { endsAt: string } | null }>("/api/thanksgiving/status");
    if (!status?.harvestHour) return;
    setHourEndsAt(Date.parse(status.harvestHour.endsAt));
    if (announced.current) return;
    announced.current = true;
    cancelNotice.current = whenNoDialog(() =>
      toast("Harvest hour!", { description: "For the next hour every catch counts double. Go, go, go." })
    );
  }, []);
  const checkPoints = useCallback(async () => {
    const board = await fetchJson<{ viewerTotal: number }>("/api/thanksgiving");
    if (board) setMine(`You have ${board.viewerTotal} ${board.viewerTotal === 1 ? "point" : "points"}`);
  }, []);
  usePoll(harvestWindow && !harvestLive, checkHour);
  usePoll(finalHour, checkPoints);

  // As harvest hour ends, its own words stay up while the strip folds away.
  const harvest = hourEndsAt !== null && !finalHour;
  const left = Math.max(0, (harvest ? hourEndsAt : contest.closesAt.getTime()) - now);
  const parts = harvest
    ? ["Harvest hour", "Everything counts double", `${formatCountdown(left)} left`]
    : ["Final hour", `${formatCountdown(left)} left`, "The board is dark", mine];

  return (
    // No live region: it ticks every second. The toast announces harvest hour.
    <Reveal open={harvestLive || finalHour} className="bg-well">
      <Link
        href="/thanksgiving"
        className={cn(
          "mx-auto flex min-h-9 max-w-[80rem] flex-wrap items-center justify-center gap-x-2 gap-y-0.5 px-4 py-1.5 text-center text-sm text-foreground md:px-6",
          "hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        )}
      >
        <LeafSprite variant={harvest ? 2 : 0} className="h-4 w-4 shrink-0" />
        {parts.filter(Boolean).map((part, index) => (
          <Fragment key={index}>
            {/* Phones: always two lines, so a line never starts with a dot. */}
            {index === 2 ? <span aria-hidden className="h-0 basis-full sm:hidden" /> : null}
            <span className={cn(index === 0 ? "font-medium" : "", index > 0 && "before:mr-2 before:text-muted-foreground before:content-['·']", index === 2 && "max-sm:before:hidden")}>
              {index === (harvest ? 2 : 1) ? <span className="font-mono-broadcast tabular-nums">{part}</span> : part}
            </span>
          </Fragment>
        ))}
      </Link>
    </Reveal>
  );
}
