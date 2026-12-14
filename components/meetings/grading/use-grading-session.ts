"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { errorMessage, meetingsApi } from "@/src/lib/meetings/client/api";
import { stepInQueue } from "@/src/lib/meetings/grading-queue";
import type { MeetingWatchState } from "@/src/lib/meetings/protocol";
import type { MeetingGradingItem, MeetingGradingPackage } from "@/src/lib/meetings/types";

/** Scores, grader progress and the live group feedback come back this often while grading. */
const POLL_MS = 2000;

/** One load of the package on screen. `startedAt` lets the feedback box drop answers older than its own save. */
export type GradingLoad = { mediaId: string; pkg: MeetingGradingPackage; startedAt: number };

export type GradingSession = {
  /** A Final Cut is playing in an execs-only meeting: the grading panel applies. */
  active: boolean;
  load: GradingLoad | null;
  error: string | null;
  queue: MeetingGradingItem[] | null;
  /** 1-based place of the package on screen in the queue (null once everyone finished it). */
  position: number | null;
  previous: MeetingGradingItem | null;
  next: MeetingGradingItem | null;
  /** Load the package and the queue again now (after a save). */
  reload: () => Promise<void>;
  /** Load the queue again (the picker opening). */
  reloadQueue: () => Promise<void>;
};

/**
 * Grading session state for the call. There is nothing extra in the room: the session is the
 * watch-together video. While a Final Cut plays in an execs-only meeting, everyone's panel loads
 * that package's grade panel from the Portal and refreshes it every 2 seconds, which is how the
 * group feedback typed on one device shows up on the others.
 */
export function useGradingSession(input: {
  execsOnly: boolean;
  watch: MeetingWatchState | null;
  /** Kind of the cut being watched, once loaded (null while loading). */
  cutKind: "initial" | "final" | null;
}): GradingSession {
  const { execsOnly, watch, cutKind } = input;
  const mediaId = execsOnly && watch && cutKind === "final" ? watch.mediaId : null;
  const [load, setLoad] = useState<GradingLoad | null>(null);
  const [error, setError] = useState<{ mediaId: string; message: string } | null>(null);
  const [queue, setQueue] = useState<MeetingGradingItem[] | null>(null);

  // Only the newest request lands: a slow answer for the last package (or an older poll) never
  // replaces a newer one.
  const generation = useRef(0);
  const fetchPackage = useCallback(async (id: string) => {
    const mine = ++generation.current;
    const startedAt = Date.now();
    try {
      const pkg = await meetingsApi.gradingPackage(id);
      if (mine !== generation.current) return;
      setLoad({ mediaId: id, pkg, startedAt });
      setError(null);
    } catch (cause) {
      if (mine !== generation.current) return;
      setError({ mediaId: id, message: errorMessage(cause, "Couldn't load this package's grades.") });
    }
  }, []);

  const reloadQueue = useCallback(async () => {
    if (!execsOnly) return;
    try {
      setQueue((await meetingsApi.gradingQueue()).items);
    } catch {
      // The panel keeps the last queue; Next and Previous just stay as they were.
    }
  }, [execsOnly]);

  // Poll the package on screen. One request at a time; paused while the tab is hidden.
  useEffect(() => {
    if (!mediaId) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const tick = async (first: boolean) => {
      // The queue loads with each new package (Next and Previous read it), not on every tick.
      if (first) void reloadQueue();
      if (document.visibilityState === "visible") await fetchPackage(mediaId);
      if (!stopped) timer = setTimeout(() => void tick(false), POLL_MS);
    };
    void tick(true);
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    };
  }, [mediaId, fetchPackage, reloadQueue]);

  const current = load && load.mediaId === mediaId ? load : null;
  const pkg = current?.pkg ?? null;
  const index = pkg && queue ? queue.findIndex((item) => item.rowId === pkg.rowId) : -1;

  return {
    active: Boolean(mediaId),
    load: current,
    error: error && error.mediaId === mediaId ? error.message : null,
    queue,
    position: index >= 0 ? index + 1 : null,
    previous: pkg && queue ? stepInQueue(queue, pkg, -1) : null,
    next: pkg && queue ? stepInQueue(queue, pkg, 1) : null,
    reload: useCallback(async () => {
      if (mediaId) await Promise.all([fetchPackage(mediaId), reloadQueue()]);
    }, [mediaId, fetchPackage, reloadQueue]),
    reloadQueue
  };
}
