"use client";

import { useEffect, useState } from "react";
import { Panel } from "@/components/kit/panel";
import { formatTurnInDay } from "@/src/lib/work-turn-in";

const pad = (value: number) => String(value).padStart(2, "0");

function formatLeft(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  return `${pad(hours)}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
}

/**
 * Student Home: counts down the last 36 hours before turn-in closes for the semester
 * (Admin → School years). Starts from the server's clock so the first paint matches.
 */
export function TurnInCountdown({ dateKey, closesAt, now }: { dateKey: string; closesAt: string; now: string }) {
  const closeMs = Date.parse(closesAt);
  const [nowMs, setNowMs] = useState(() => Date.parse(now));

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const left = closeMs - nowMs;
  const closed = left <= 0;

  return (
    <Panel id="home-turn-in-countdown" title="Semester turn-in closes soon" titleAs="h2" bodyClassName="flex flex-col gap-1">
      <p className="font-mono text-4xl font-semibold leading-none tracking-tight tabular-nums" role="timer" aria-live="off">
        {closed ? "00:00:00" : formatLeft(left)}
      </p>
      <p className="text-sm text-muted-foreground">
        {closed
          ? "Turn-in is closed for the semester."
          : `The Portal stops taking work after ${formatTurnInDay(dateKey)} at 11:59 PM Pacific. Turn in everything before then.`}
      </p>
    </Panel>
  );
}
