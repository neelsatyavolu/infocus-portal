/**
 * Level math for the review player's audio meter (components/review/audio-meter.tsx).
 * Levels are dBFS: 0 is full scale, the meter's floor is METER_FLOOR_DB.
 */

export const METER_FLOOR_DB = -60;
/** Where the bar turns yellow, then red (Premiere's look: green to -12, yellow to -3). */
export const METER_WARN_DB = -12;
export const METER_HOT_DB = -3;
/** The bar falls this fast after a peak, in dB per second. */
export const METER_FALL_DB_PER_SECOND = 24;
/** How long the peak line holds before it falls, in ms. */
export const METER_PEAK_HOLD_MS = 1500;
/** A sample at or above this counts as a clip. */
export const METER_CLIP_DB = -0.1;
/** Scale marks drawn across both bars. */
export const METER_TICKS_DB = [0, -6, -12, -24, -36, -48] as const;

/** The highest absolute sample in a block (0..1+). */
export function blockPeak(samples: ArrayLike<number>): number {
  let peak = 0;
  for (let index = 0; index < samples.length; index += 1) {
    const value = Math.abs(samples[index]);
    if (value > peak) peak = value;
  }
  return peak;
}

/**
 * A linear amplitude in dBFS, clamped to the floor. `volume` undoes the player's volume slider,
 * which the browser applies before the meter hears the audio, so the meter shows the file's level.
 */
export function amplitudeToDb(amplitude: number, volume = 1): number {
  const level = volume > 0.001 ? amplitude / volume : 0;
  if (level <= 0) return METER_FLOOR_DB;
  return Math.max(METER_FLOOR_DB, 20 * Math.log10(level));
}

/** 0 at the floor, 1 at 0 dBFS. */
export function dbToFraction(db: number): number {
  return Math.min(1, Math.max(0, (db - METER_FLOOR_DB) / -METER_FLOOR_DB));
}

/** The shown level: jumps up to a louder block, falls back at the fall rate. */
export function decayLevel(shownDb: number, blockDb: number, elapsedMs: number): number {
  if (blockDb >= shownDb) return blockDb;
  return Math.max(blockDb, shownDb - (METER_FALL_DB_PER_SECOND * elapsedMs) / 1000);
}

export type PeakHold = { db: number; at: number };

/** Where the peak line sits now: at the held peak for the hold time, then falling. */
export function peakLineDb(hold: PeakHold, now: number): number {
  const held = now - hold.at;
  if (held <= METER_PEAK_HOLD_MS) return hold.db;
  return Math.max(METER_FLOOR_DB, hold.db - (METER_FALL_DB_PER_SECOND * (held - METER_PEAK_HOLD_MS)) / 1000);
}

/** The peak line takes any level at or above where it sits now and starts holding again. */
export function holdPeak(hold: PeakHold, levelDb: number, now: number): PeakHold {
  return levelDb >= peakLineDb(hold, now) ? { db: levelDb, at: now } : hold;
}
