import { describe, expect, it } from "vitest";
import { deliverySackX, FLIGHT_MS, FLIGHT_START_MS, DELIVERY_MS } from "@/components/christmas/big-delivery";

describe("deliverySackX", () => {
  it("follows the flight's stops and moves straight between them", () => {
    expect(deliverySackX(0.25)).toBeCloseTo(0.12);
    expect(deliverySackX(0.5)).toBeCloseTo(0.38);
    expect(deliverySackX(0.625)).toBeCloseTo(0.51);
    expect(deliverySackX(1)).toBeCloseTo(1.05);
  });

  it("clamps outside the flight", () => {
    expect(deliverySackX(-1)).toBeCloseTo(deliverySackX(0));
    expect(deliverySackX(2)).toBeCloseTo(1.05);
  });

  it("is over the window for every drop the goodies make", () => {
    for (let share = 0.28; share <= 0.94 + 1e-9; share += 0.06) {
      expect(deliverySackX(share)).toBeGreaterThan(0.1);
      expect(deliverySackX(share)).toBeLessThan(1);
    }
  });

  it("lands the sleigh before the scene fades", () => {
    expect(FLIGHT_START_MS + FLIGHT_MS).toBeLessThan(DELIVERY_MS);
  });
});
