import { describe, expect, it } from "vitest";
import { fittingTabCount } from "@/components/shell/app-top-bar";

describe("fittingTabCount", () => {
  // Each tab adds a 4px gap.
  it("shows every tab when they all fit", () => {
    expect(fittingTabCount([100, 100, 100], 80, 312)).toBe(3);
  });

  it("drops tabs until the rest fit beside More", () => {
    // 3 tabs need 312; 2 tabs (208) + More (80) = 288 fits in 300.
    expect(fittingTabCount([100, 100, 100], 80, 300)).toBe(2);
    expect(fittingTabCount([100, 100, 100], 80, 200)).toBe(1);
  });

  it("can leave only More", () => {
    expect(fittingTabCount([100, 100], 80, 90)).toBe(0);
  });
});
