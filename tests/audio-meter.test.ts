import { describe, expect, it } from "vitest";
import {
  amplitudeToDb,
  blockPeak,
  dbToFraction,
  decayLevel,
  holdPeak,
  METER_FALL_DB_PER_SECOND,
  METER_FLOOR_DB,
  METER_PEAK_HOLD_MS,
  peakLineDb
} from "@/src/lib/audio-meter";

describe("audio meter levels", () => {
  it("finds the loudest sample either side of zero", () => {
    expect(blockPeak([0.1, -0.5, 0.3])).toBe(0.5);
    expect(blockPeak([])).toBe(0);
  });

  it("converts amplitude to dBFS, clamped to the floor", () => {
    expect(amplitudeToDb(1)).toBeCloseTo(0);
    expect(amplitudeToDb(0.5)).toBeCloseTo(-6.02, 1);
    expect(amplitudeToDb(0)).toBe(METER_FLOOR_DB);
    expect(amplitudeToDb(1e-9)).toBe(METER_FLOOR_DB);
  });

  it("undoes the volume slider so the meter shows the file's level", () => {
    expect(amplitudeToDb(0.25, 0.5)).toBeCloseTo(amplitudeToDb(0.5));
    expect(amplitudeToDb(0.25, 0)).toBe(METER_FLOOR_DB);
  });

  it("maps the floor to 0 and full scale to 1", () => {
    expect(dbToFraction(METER_FLOOR_DB)).toBe(0);
    expect(dbToFraction(0)).toBe(1);
    expect(dbToFraction(-30)).toBeCloseTo(0.5);
    expect(dbToFraction(6)).toBe(1);
  });

  it("jumps up at once and falls at the fall rate", () => {
    expect(decayLevel(-30, -10, 16)).toBe(-10);
    expect(decayLevel(-10, -60, 1000)).toBeCloseTo(-10 - METER_FALL_DB_PER_SECOND);
    expect(decayLevel(-10, -12, 1000)).toBe(-12);
  });

  it("holds the peak line, then lets it fall", () => {
    const hold = holdPeak({ db: METER_FLOOR_DB, at: 0 }, -6, 0);
    expect(hold).toEqual({ db: -6, at: 0 });
    expect(holdPeak(hold, -20, 500)).toBe(hold);
    expect(peakLineDb(hold, METER_PEAK_HOLD_MS)).toBe(-6);
    expect(peakLineDb(hold, METER_PEAK_HOLD_MS + 1000)).toBeCloseTo(-6 - METER_FALL_DB_PER_SECOND);
    // Once the line has fallen below a new level, that level takes over.
    expect(holdPeak(hold, -20, METER_PEAK_HOLD_MS + 1000)).toEqual({ db: -20, at: METER_PEAK_HOLD_MS + 1000 });
  });
});
