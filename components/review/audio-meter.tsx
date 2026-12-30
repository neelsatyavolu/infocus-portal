"use client";

import { useEffect, useRef } from "react";
import type { MeterTaps } from "@/components/review/use-audio-meter";
import {
  amplitudeToDb,
  blockPeak,
  dbToFraction,
  decayLevel,
  holdPeak,
  METER_CLIP_DB,
  METER_FLOOR_DB,
  METER_HOT_DB,
  METER_TICKS_DB,
  METER_WARN_DB,
  peakLineDb,
  type PeakHold
} from "@/src/lib/audio-meter";

const BAR_GAP = 3;
const CLIP_HOLD_MS = 2000;
const COLORS = { green: "#2BB673", yellow: "#E8C547", red: "#E5484D", track: "rgb(255 255 255 / 0.08)", tick: "rgb(255 255 255 / 0.28)" };

type Channel = { shown: number; hold: PeakHold; clipAt: number };

function freshChannel(): Channel {
  return { shown: METER_FLOOR_DB, hold: { db: METER_FLOOR_DB, at: 0 }, clipAt: -Infinity };
}

/** Fills one bar bottom-up in green, yellow from -12 dB, red from -3 dB. */
function drawBar(ctx: CanvasRenderingContext2D, x: number, width: number, height: number, channel: Channel, now: number) {
  const top = (db: number) => height - dbToFraction(db) * height;
  ctx.fillStyle = COLORS.track;
  ctx.fillRect(x, 0, width, height);
  const level = channel.shown;
  const bands: Array<[number, number, string]> = [
    [METER_FLOOR_DB, METER_WARN_DB, COLORS.green],
    [METER_WARN_DB, METER_HOT_DB, COLORS.yellow],
    [METER_HOT_DB, 0, COLORS.red]
  ];
  for (const [from, to, color] of bands) {
    if (level <= from) break;
    const upper = Math.min(level, to);
    ctx.fillStyle = color;
    ctx.fillRect(x, top(upper), width, top(from) - top(upper));
  }
  const peak = peakLineDb(channel.hold, now);
  if (peak > METER_FLOOR_DB) {
    ctx.fillStyle = peak >= METER_HOT_DB ? COLORS.red : peak >= METER_WARN_DB ? COLORS.yellow : COLORS.green;
    ctx.fillRect(x, Math.max(0, top(peak) - 1), width, 2);
  }
  if (now - channel.clipAt < CLIP_HOLD_MS) {
    ctx.fillStyle = COLORS.red;
    ctx.fillRect(x, 0, width, 3);
  }
}

/**
 * A Premiere-style stereo peak meter over the right edge of the video: two bars in dBFS from
 * -60 to 0, a peak line that holds for 1.5 s, and a red cap for 2 s after a clip. Drawn on a
 * canvas each frame, so playback never re-renders React. `volume` is the player's slider, undone
 * so the bars show the file's own level.
 */
export function AudioMeter({ taps, volume }: { taps: MeterTaps; volume: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const volumeRef = useRef(volume);
  useEffect(() => {
    volumeRef.current = volume;
  }, [volume]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const buffers = [new Float32Array(taps.left.fftSize), new Float32Array(taps.right.fftSize)];
    const channels = [freshChannel(), freshChannel()];
    let last = performance.now();
    let frame = 0;

    const draw = (now: number) => {
      const ratio = window.devicePixelRatio || 1;
      const width = Math.round(canvas.clientWidth * ratio);
      const height = Math.round(canvas.clientHeight * ratio);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      const elapsed = now - last;
      last = now;
      [taps.left, taps.right].forEach((analyser, index) => {
        analyser.getFloatTimeDomainData(buffers[index]);
        const blockDb = amplitudeToDb(blockPeak(buffers[index]), volumeRef.current);
        const channel = channels[index];
        channel.shown = decayLevel(channel.shown, blockDb, elapsed);
        channel.hold = holdPeak(channel.hold, blockDb, now);
        if (blockDb >= METER_CLIP_DB) channel.clipAt = now;
      });

      ctx.clearRect(0, 0, width, height);
      const gap = BAR_GAP * ratio;
      const barWidth = (width - gap) / 2;
      channels.forEach((channel, index) => drawBar(ctx, index * (barWidth + gap), barWidth, height, channel, now));
      ctx.fillStyle = COLORS.tick;
      for (const db of METER_TICKS_DB) {
        const y = Math.round(height - dbToFraction(db) * height);
        ctx.fillRect(0, Math.min(height - ratio, y), width, ratio);
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [taps]);

  return (
    <div
      role="img"
      aria-label="Audio levels, left and right"
      className="pointer-events-none absolute bottom-2 right-2 top-2 flex w-control gap-1 rounded-sm bg-black/65 p-1"
    >
      <canvas ref={canvasRef} className="h-full min-w-0 flex-1" />
      <ol aria-hidden className="relative w-3 font-mono-broadcast text-[9px] leading-none text-white/60">
        {METER_TICKS_DB.map((db) => (
          <li key={db} className="absolute right-0 -translate-y-1/2" style={{ top: `${(1 - dbToFraction(db)) * 100}%` }}>
            {Math.abs(db)}
          </li>
        ))}
      </ol>
    </div>
  );
}
