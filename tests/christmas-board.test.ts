import { describe, expect, it } from "vitest";
import {
  acceptsChristmasCatches,
  christmasBreakdown,
  christmasCarryOverKinds,
  christmasContestFor,
  christmasPhase,
  christmasYear,
  CHRISTMAS_CONTEST,
  CHRISTMAS_GAME,
  CHRISTMAS_KINDS,
  isChristmasBoardHidden,
  isChristmasContestOpen,
  isChristmasLeaderboardOpen,
  seesChristmasBoard
} from "@/src/lib/christmas-board";
import { acceptsHalloweenCatches, HALLOWEEN_GAME, halloweenCarryOverKinds } from "@/src/lib/halloween-board";
import { cappedCarryOver, rankSeason, readCounts, seasonTotal, type SeasonEntry } from "@/src/lib/seasonal-game";
import { emptyRecentFor, judgeCatchesWith } from "@/src/lib/thanksgiving-guard";
import type { ChristmasKind } from "@/src/lib/christmas-board";

const entry = (userId: string, counts: Partial<Record<ChristmasKind, number>>, bonus = 0): SeasonEntry<ChristmasKind> => ({
  userId,
  name: userId,
  bonus,
  gifts: 0,
  gingerbread: 0,
  cocoa: 0,
  stars: 0,
  ...counts
});

describe("Christmas kinds and points", () => {
  it("has the four kinds, a shooting star worth five", () => {
    expect(CHRISTMAS_KINDS).toEqual(["gifts", "gingerbread", "cocoa", "stars"]);
    expect(CHRISTMAS_GAME.points).toEqual({ gifts: 1, gingerbread: 1, cocoa: 1, stars: 5 });
    expect(seasonTotal(CHRISTMAS_GAME, entry("abby", { gifts: 3, gingerbread: 1, stars: 1 }))).toBe(9);
    expect(seasonTotal(CHRISTMAS_GAME, entry("abby", { gifts: 1 }, 2))).toBe(3);
  });

  it("has cheat-check limits for every kind", () => {
    for (const kind of CHRISTMAS_KINDS) expect(CHRISTMAS_GAME.rules[kind].minAgeMs).toBeGreaterThan(0);
  });

  it("ranks by points, then stars, then name; ties share a rank; nobody with nothing", () => {
    const rows = rankSeason(CHRISTMAS_GAME, [
      entry("otto", { gifts: 10 }),
      entry("abby", { gifts: 5, stars: 1 }),
      entry("sage", { gifts: 10 }),
      entry("zed", { gifts: 12 }),
      entry("nobody", {})
    ]);
    expect(rows.map((row) => [row.userId, row.total, row.rank])).toEqual([
      ["zed", 12, 1],
      ["abby", 10, 2],
      ["otto", 10, 3],
      ["sage", 10, 3]
    ]);
  });

  it("reads stored counts safely", () => {
    expect(readCounts(CHRISTMAS_GAME, { gifts: 3.7, stars: -1, extra: 9, cocoa: "2" })).toEqual({ gifts: 3, gingerbread: 0, cocoa: 2, stars: 0 });
    expect(readCounts(CHRISTMAS_GAME, null)).toEqual({ gifts: 0, gingerbread: 0, cocoa: 0, stars: 0 });
  });

  it("describes a row's catches", () => {
    expect(christmasBreakdown({ gifts: 12, gingerbread: 1, cocoa: 0, stars: 1 })).toBe("12 presents · 1 gingerbread man · 1 shooting star");
  });

  it("judges catches with the Christmas limits", () => {
    const now = Date.parse("2026-12-05T12:00:00-08:00");
    const verdicts = judgeCatchesWith(CHRISTMAS_GAME.rules, {
      catches: [
        { kind: "stars", at: now - 3_000, age: 900 },
        { kind: "stars", at: now - 2_000, age: 800 },
        { kind: "stars", at: now - 1_000, age: 700 },
        { kind: "gifts", at: now - 500, age: 50 }
      ],
      now,
      offsetMs: 0,
      recent: emptyRecentFor(CHRISTMAS_KINDS),
      automation: false
    });
    expect(verdicts.map((verdict) => verdict.reason)).toEqual([null, null, "rate-limit", "inhuman-reaction"]);
  });
});

describe("Christmas carry-over", () => {
  it("brings presents and treats (as gingerbread), capped", () => {
    expect(cappedCarryOver(CHRISTMAS_GAME, christmasCarryOverKinds({ gifts: 12, treats: 4 }))).toEqual({ gifts: 12, gingerbread: 4 });
    expect(cappedCarryOver(CHRISTMAS_GAME, christmasCarryOverKinds({ gifts: 9_999, treats: 9_999 }))).toEqual({ gifts: 150, gingerbread: 40 });
    expect(cappedCarryOver(CHRISTMAS_GAME, christmasCarryOverKinds({ gifts: -3, treats: 0 }))).toEqual({});
  });

  it("never carries over kinds without a cap", () => {
    expect(cappedCarryOver(CHRISTMAS_GAME, { stars: 50, cocoa: 3 })).toEqual({});
  });

  it("caps Halloween's pumpkins and candy", () => {
    expect(cappedCarryOver(HALLOWEEN_GAME, halloweenCarryOverKinds({ smashed: 1_000, candy: 7 }))).toEqual({ pumpkins: 150, candy: 7 });
  });
});

describe("Christmas contest phases (Pacific)", () => {
  const at = (iso: string) => new Date(iso);

  it("is open until 11 PM Dec 11, blind until 11:59 PM, closed until 8 AM Dec 12, then revealed", () => {
    expect(christmasPhase(at("2026-12-11T22:59:59.999-08:00"))).toBe("open");
    expect(christmasPhase(at("2026-12-11T23:00:00-08:00"))).toBe("blind");
    expect(christmasPhase(at("2026-12-11T23:59:59.999-08:00"))).toBe("blind");
    expect(christmasPhase(at("2026-12-12T00:00:00-08:00"))).toBe("closed");
    expect(christmasPhase(at("2026-12-12T07:59:59.999-08:00"))).toBe("closed");
    expect(christmasPhase(at("2026-12-12T08:00:00-08:00"))).toBe("revealed");
  });

  it("hides the standings from everyone but the super admin while dark", () => {
    const dark = at("2026-12-11T23:30:00-08:00");
    expect(isChristmasBoardHidden(dark)).toBe(true);
    expect(seesChristmasBoard(dark, "EXECUTIVE_PRODUCER")).toBe(false);
    expect(seesChristmasBoard(dark, "SUPER_ADMIN")).toBe(true);
    expect(seesChristmasBoard(at("2026-12-12T08:00:00-08:00"), null)).toBe(true);
  });

  it("closes at 11:59 PM Friday", () => {
    expect(isChristmasContestOpen(at("2026-12-11T23:59:59.999-08:00"))).toBe(true);
    expect(isChristmasContestOpen(at("2026-12-12T00:00:00-08:00"))).toBe(false);
    expect(CHRISTMAS_CONTEST.prizeDays).toBe(1);
  });

  it("shows the leaderboard from Nov 29 until the reveal, in 2026 only", () => {
    expect(isChristmasLeaderboardOpen(at("2026-11-28T23:59:59-08:00"))).toBe(false);
    expect(isChristmasLeaderboardOpen(at("2026-11-29T00:00:00-08:00"))).toBe(true);
    expect(isChristmasLeaderboardOpen(at("2026-12-12T07:59:59-08:00"))).toBe(true);
    expect(isChristmasLeaderboardOpen(at("2026-12-12T08:00:00-08:00"))).toBe(false);
    expect(christmasContestFor(at("2026-12-20T12:00:00-08:00"))).toBe(CHRISTMAS_CONTEST);
    expect(christmasContestFor(at("2027-12-05T12:00:00-08:00"))).toBeNull();
  });

  it("files Dec 31 evening and Jan 1 under that December's board", () => {
    expect(christmasYear(at("2026-12-31T22:00:00-08:00"))).toBe(2026);
    expect(christmasYear(at("2027-01-01T09:00:00-08:00"))).toBe(2026);
  });
});

describe("in-season acceptance (Pacific, a day of slack)", () => {
  const at = (iso: string) => new Date(iso);

  it("takes Halloween catches Oct 14 through Nov 1 only", () => {
    expect(acceptsHalloweenCatches(at("2026-10-13T23:59:00-07:00"))).toBe(false);
    expect(acceptsHalloweenCatches(at("2026-10-14T00:00:00-07:00"))).toBe(true);
    expect(acceptsHalloweenCatches(at("2026-10-31T23:00:00-07:00"))).toBe(true);
    expect(acceptsHalloweenCatches(at("2026-11-01T23:59:00-08:00"))).toBe(true);
    expect(acceptsHalloweenCatches(at("2026-11-02T00:00:00-08:00"))).toBe(false);
    expect(acceptsHalloweenCatches(at("2026-11-26T12:00:00-08:00"))).toBe(false);
  });

  it("takes Christmas catches Nov 28 through Jan 1 only", () => {
    expect(acceptsChristmasCatches(at("2026-11-27T12:00:00-08:00"))).toBe(false);
    expect(acceptsChristmasCatches(at("2026-11-28T00:00:00-08:00"))).toBe(true);
    expect(acceptsChristmasCatches(at("2027-01-01T12:00:00-08:00"))).toBe(true);
    expect(acceptsChristmasCatches(at("2027-01-02T00:00:00-08:00"))).toBe(false);
  });
});
