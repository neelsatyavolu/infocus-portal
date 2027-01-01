import { afterEach, describe, expect, it, vi } from "vitest";
import { canBypassHubMaintenance } from "@/src/lib/maintenance";
import { HUB_MAINTENANCE_ETA, isHubClosed } from "@/src/lib/portal-closure";

afterEach(() => vi.unstubAllEnvs());

describe("Portal closure", () => {
  it("closes until January 7, 2027 at 9 AM Pacific, then reopens by itself", () => {
    expect(isHubClosed(new Date("2027-01-07T16:59:59Z"))).toBe(true);
    expect(isHubClosed(new Date("2027-01-07T17:00:00Z"))).toBe(false);
    expect(HUB_MAINTENANCE_ETA).toMatch(/^Thursday, January 7 at 9:00\sAM$/);
  });

  it("keeps producers in and students out", () => {
    for (const role of ["ASSOCIATE_PRODUCER", "EXECUTIVE_PRODUCER", "ADVISER", "SUPER_ADMIN"] as const) {
      expect(canBypassHubMaintenance(role, "producer@example.edu")).toBe(true);
    }
    expect(canBypassHubMaintenance(null, "student@example.edu")).toBe(false);
  });

  it("lets the App Review demo account in", () => {
    vi.stubEnv("APP_REVIEW_EMAIL", "review@example.edu");
    expect(canBypassHubMaintenance(null, "review@example.edu")).toBe(true);
  });
});
