"use client";

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { Loader2, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/src/lib/utils";
import { diagEvent, errorText } from "@/src/lib/meetings/client/diagnostics";
import { watchCountingDown } from "@/src/lib/meetings/client/watch-sync";
import type { WatchParty } from "./use-watch-party";
import { useWatchSync } from "./use-watch-sync";
import { WatchCommentBox } from "./watch-comment-box";
import { WatchControls, WatchHeader } from "./watch-controls";

/** After a tap on a touch screen, the plates stay up this long while the video plays. */
const TAP_REVEAL_MS = 3000;
/** While playing, the plates only show on hover or keyboard focus (they stay up when paused). */
const PLATES_ON_HOVER =
  "pointer-events-none opacity-0 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100";

/** Scrubbing sends one seek once the thumb rests this long (dragging would flood the room). */
const SCRUB_COMMIT_MS = 250;
/** A failed load fetches a fresh playback URL at most this often (URLs expire after ~30 minutes). */
const RELOAD_EVERY_MS = 30_000;

type VideoWithSink = HTMLVideoElement & {
  sinkId?: string;
  setSinkId?: (id: string) => Promise<void>;
  webkitEnterFullscreen?: () => void;
};

/** Centered over the video, between the top and bottom plates. */
function Note({ children }: { children: ReactNode }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#0F110F]/70 p-4 text-center text-sm text-[var(--soft-white)]">
      {children}
    </div>
  );
}

/**
 * The watch-together player on the stage. Everyone plays the same cut on their own device, kept
 * in step by the room; play, pause, seek and stop are shared, volume is just this device.
 */
export function WatchTile({
  party,
  placement,
  sinkId,
  onChange
}: {
  party: WatchParty;
  placement: "main" | "grid" | "strip";
  sinkId: string;
  onChange: () => void;
}) {
  const { watch, cut, error, volume, muted, setVolume, setMuted } = party;
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const holdRef = useRef(false);
  const scrubTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastReload = useRef(0);
  const tapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [tapped, setTapped] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(cut?.durationSeconds ?? Number.NaN);
  const [scrub, setScrub] = useState<number | null>(null);
  const [buffering, setBuffering] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const src = cut?.playbackUrl ?? null;
  const { needsSound, enableSound, holdUntilEcho } = useWatchSync({ videoRef, watch, src, serverNow: party.serverNow, holdRef });
  const small = placement === "strip";

  useEffect(() => () => {
    if (scrubTimer.current) clearTimeout(scrubTimer.current);
    if (tapTimer.current) clearTimeout(tapTimer.current);
  }, []);

  useEffect(() => {
    const el = videoRef.current as VideoWithSink | null;
    if (!el?.setSinkId || (el.sinkId ?? "") === sinkId) return;
    void el.setSinkId(sinkId).catch((err: unknown) => diagEvent("watch_sink_failed", { message: errorText(err) }));
  }, [sinkId, src]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.volume = volume;
    el.muted = muted;
  }, [volume, muted, src]);

  if (!watch) return null;
  const countingDown = watchCountingDown(watch, party.serverNow());
  // The room still says "playing" once the video runs out; show Play, and play again from the top.
  const ended = Number.isFinite(duration) && duration > 0 && time >= duration - 0.25;
  const playing = watch.playing && !ended;
  const plates = cn("transition-opacity duration-200", playing && !tapped && scrub === null && PLATES_ON_HOVER);

  // Touch screens have no hover: a tap brings the plates up for a moment.
  const revealOnTap = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse") return;
    setTapped(true);
    if (tapTimer.current) clearTimeout(tapTimer.current);
    tapTimer.current = setTimeout(() => setTapped(false), TAP_REVEAL_MS);
  };

  const onVideoError = () => {
    const now = Date.now();
    if (now - lastReload.current > RELOAD_EVERY_MS) {
      lastReload.current = now;
      party.reload();
      return;
    }
    setLoadFailed(true);
  };

  const scrubTo = (seconds: number) => {
    holdRef.current = true;
    setScrub(seconds);
    if (scrubTimer.current) clearTimeout(scrubTimer.current);
    scrubTimer.current = setTimeout(() => {
      const el = videoRef.current;
      if (el) el.currentTime = seconds;
      party.seek(seconds);
      holdUntilEcho();
      holdRef.current = false;
      setScrub(null);
    }, SCRUB_COMMIT_MS);
  };

  const playPause = () => {
    const el = videoRef.current;
    const position = el?.currentTime ?? 0;
    if (playing) {
      el?.pause();
      party.pause(position);
      holdUntilEcho();
    } else {
      party.play(ended ? 0 : position);
    }
  };

  const fullscreen = () => {
    const container = containerRef.current;
    const el = videoRef.current as VideoWithSink | null;
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else if (container?.requestFullscreen) void container.requestFullscreen().catch(() => undefined);
    else el?.webkitEnterFullscreen?.();
  };

  const player = (
    <div
      ref={containerRef}
      onPointerUp={revealOnTap}
      aria-label={cut ? `Watching together: ${cut.topic}, ${cut.label}` : "Watching together"}
      className="@container group relative h-full min-h-0 w-full overflow-hidden rounded-md bg-[#0F110F] outline outline-1 outline-[var(--ink-4)]"
    >
      {src ? (
        <video
          key={src}
          ref={videoRef}
          src={src}
          playsInline
          preload="auto"
          className="h-full w-full object-contain"
          onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
          onDurationChange={(event) => setDuration(event.currentTarget.duration)}
          onEnded={(event) => party.finish(event.currentTarget.duration)}
          onWaiting={() => setBuffering(true)}
          onPlaying={() => setBuffering(false)}
          onCanPlay={() => {
            setBuffering(false);
            setLoadFailed(false);
          }}
          onError={onVideoError}
        />
      ) : null}

      {error || loadFailed ? (
        <Note>
          <span>{error ?? "Couldn't play this video."}</span>
          {!small ? (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setLoadFailed(false);
                party.reload();
              }}
            >
              Try again
            </Button>
          ) : null}
        </Note>
      ) : !cut ? (
        <Note>
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
          {!small ? <span>Loading the video…</span> : null}
        </Note>
      ) : countingDown ? (
        <Note>{small ? "Starting…" : `${watch.byName} started it. Starting…`}</Note>
      ) : buffering ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[var(--soft-white)]" aria-label="Loading" />
        </div>
      ) : null}

      {/* Plates after the notes, so the shared actions stay usable over them. */}
      <WatchHeader
        title={cut ? `${cut.topic} · ${cut.label}` : "Watch together"}
        cycle={cut && !small ? cut.cycleNumber : null}
        small={small}
        className={small ? undefined : plates}
        onChange={cut && !small ? onChange : undefined}
        onStop={cut && !small ? party.stop : undefined}
      />

      {needsSound && !small ? (
        <Button size="sm" className="absolute left-1/2 top-14 -translate-x-1/2" onClick={enableSound}>
          <Volume2 className="h-4 w-4" aria-hidden /> Tap for sound
        </Button>
      ) : null}

      {cut && !small ? (
        <WatchControls
          playing={playing}
          time={scrub ?? time}
          duration={duration}
          volume={volume}
          muted={muted}
          compact={placement !== "main"}
          className={plates}
          onPlayPause={playPause}
          onScrub={scrubTo}
          onVolume={(next) => {
            setVolume(next);
            setMuted(next === 0);
          }}
          onMute={() => setMuted(!muted)}
          onFullscreen={fullscreen}
        />
      ) : null}
    </div>
  );

  // On the main stage, an Initial Cut gets the review page's comment box under the picture.
  if (placement !== "main" || cut?.kind !== "initial") return player;
  return (
    <div className="flex h-full w-full flex-col overflow-hidden rounded-md bg-card">
      <div className="min-h-0 flex-1">{player}</div>
      <WatchCommentBox versionId={cut.versionId} time={scrub ?? time} />
    </div>
  );
}
