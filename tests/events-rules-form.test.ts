import { describe, expect, it } from "vitest";
import {
  errorAt,
  instantToPacificLocal,
  moveSpiritDay,
  nextDateKey,
  pacificLocalToInstant,
  spiritWeekDraft,
  spiritWeekPolicy
} from "@/app/(app)/admin/events-rules-form";
import { DEFAULT_EVENTS_POLICY, eventsPolicySchema } from "@/src/lib/policy/events-policy";

describe("contest times in Pacific", () => {
  it("shows a stored moment as Pacific wall time", () => {
    expect(instantToPacificLocal("2026-11-05T23:59:59.999-08:00")).toBe("2026-11-05T23:59");
    expect(instantToPacificLocal("2027-06-01T03:30:00Z")).toBe("2027-05-31T20:30");
    expect(instantToPacificLocal("nope")).toBe("");
  });

  it("turns Pacific wall time back into a moment with the right offset", () => {
    expect(pacificLocalToInstant("2026-11-05T23:59", true)).toBe("2026-11-05T23:59:59.999-08:00");
    expect(pacificLocalToInstant("2027-05-31T20:30")).toBe("2027-05-31T20:30:00-07:00");
    expect(pacificLocalToInstant("")).toBe("");
    const round = pacificLocalToInstant(instantToPacificLocal("2026-12-12T08:00:00-08:00"));
    expect(new Date(round).getTime()).toBe(new Date("2026-12-12T08:00:00-08:00").getTime());
  });

  it("makes values the events schema accepts", () => {
    const contests = {
      ...DEFAULT_EVENTS_POLICY.contests,
      christmas: { ...DEFAULT_EVENTS_POLICY.contests.christmas, opensAt: pacificLocalToInstant("2027-11-27T00:00") }
    };
    expect(eventsPolicySchema.safeParse({ ...DEFAULT_EVENTS_POLICY, contests }).success).toBe(true);
  });
});

describe("Spirit Week rows", () => {
  it("round-trips the default week", () => {
    expect(spiritWeekPolicy(spiritWeekDraft(DEFAULT_EVENTS_POLICY.spiritWeek))).toEqual(DEFAULT_EVENTS_POLICY.spiritWeek);
  });

  it("moves the night rally with its day and drops it when the day is gone", () => {
    const draft = spiritWeekDraft(DEFAULT_EVENTS_POLICY.spiritWeek);
    const moved = moveSpiritDay(draft, 2, "2027-10-06");
    expect(moved.nightRally).toBe("2027-10-06");
    expect(spiritWeekPolicy({ ...draft, days: draft.days.slice(0, 2) }).nightRallyDate).toBeNull();
    expect(spiritWeekPolicy({ ...draft, days: draft.days.slice(0, 2) }).brunchFilmerDates).toEqual(["2026-10-05"]);
  });

  it("adds the next day and finds row errors", () => {
    expect(nextDateKey("2026-10-09")).toBe("2026-10-10");
    expect(nextDateKey(undefined)).toBe("");
    const errors = [{ path: "events.spiritWeek.days.1.theme", message: "Fill this in." }];
    expect(errorAt(errors, "events.spiritWeek.days.1")).toBe("Fill this in.");
    expect(errorAt(errors, "events.spiritWeek.days.10")).toBeNull();
  });
});
