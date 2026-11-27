import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  queryRaw: vi.fn(),
  catchFindMany: vi.fn(),
  catchFindFirst: vi.fn(),
  catchCreateMany: vi.fn(),
  catchCount: vi.fn(),
  catchGroupBy: vi.fn(),
  scoreUpsert: vi.fn(),
  scoreFindUnique: vi.fn(),
  scoreFindMany: vi.fn(),
  scoreUpdate: vi.fn()
}));

vi.mock("@/src/lib/prisma", () => {
  const client = {
    $queryRaw: mocks.queryRaw,
    seasonalCatch: {
      findMany: mocks.catchFindMany,
      findFirst: mocks.catchFindFirst,
      createMany: mocks.catchCreateMany,
      count: mocks.catchCount,
      groupBy: mocks.catchGroupBy
    },
    seasonalScore: { upsert: mocks.scoreUpsert, findUnique: mocks.scoreFindUnique, findMany: mocks.scoreFindMany, update: mocks.scoreUpdate }
  };
  return { prisma: { ...client, $transaction: (run: (tx: typeof client) => Promise<unknown>) => run(client) } };
});

import { CHRISTMAS_GAME, christmasCarryOverKinds } from "@/src/lib/christmas-board";
import { HALLOWEEN_GAME } from "@/src/lib/halloween-board";
import { carryOverSeason, loadSeasonBoard, recordSeasonCatches } from "@/src/server/seasonal-scores";

const NOW = new Date("2026-12-05T12:00:00-08:00");
const t = NOW.getTime();

beforeEach(() => {
  vi.clearAllMocks();
  mocks.catchFindMany.mockResolvedValue([]);
  mocks.catchCount.mockResolvedValue(0);
  mocks.catchFindFirst.mockResolvedValue(null);
});

describe("recordSeasonCatches", () => {
  it("logs every verdict under the season and adds only accepted catches to the stored counts", async () => {
    mocks.scoreFindUnique
      .mockResolvedValueOnce({ counts: { gifts: 4, stars: 1 } })
      .mockResolvedValueOnce({ id: "s1", flaggedAt: null, reviewClearedAt: null });
    const result = await recordSeasonCatches(
      CHRISTMAS_GAME,
      "abby",
      {
        sentAt: t,
        automation: false,
        catches: [
          { kind: "gifts", at: t - 4_000, age: 2_000 },
          { kind: "gifts", at: t - 3_000, age: 20 },
          { kind: "stars", at: t - 2_000, age: 900 }
        ]
      },
      NOW
    );
    expect(result).toEqual({ accepted: 2, rejected: 1 });
    const logged = mocks.catchCreateMany.mock.calls[0][0].data;
    expect(logged).toHaveLength(3);
    expect(logged.every((row: { season: string; year: number }) => row.season === "christmas" && row.year === 2026)).toBe(true);
    expect(mocks.scoreUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId_season_year: { userId: "abby", season: "christmas", year: 2026 } },
        update: { counts: { gifts: 5, gingerbread: 0, cocoa: 0, stars: 2 } }
      })
    );
  });

  it("rejects everything from an automated browser", async () => {
    mocks.scoreFindUnique.mockResolvedValue(null);
    const result = await recordSeasonCatches(
      HALLOWEEN_GAME,
      "otto",
      { sentAt: t, automation: true, catches: [{ kind: "candy", at: t - 1_000, age: 1_000 }] },
      NOW
    );
    expect(result).toEqual({ accepted: 0, rejected: 1 });
  });
});

/** carryOverSeason's own behavior, with caps (Christmas itself takes no carry-over). */
const CAPPED_GAME = { ...CHRISTMAS_GAME, carryOverCap: { gifts: 150, gingerbread: 40 } };

describe("carryOverSeason", () => {
  it("adds nothing for Christmas, which has no caps", async () => {
    expect(await carryOverSeason(CHRISTMAS_GAME, "sage", { gifts: 5 }, NOW)).toBe(false);
    expect(mocks.catchCreateMany).not.toHaveBeenCalled();
  });

  it("adds the capped counts once, treats as gingerbread", async () => {
    mocks.scoreFindUnique.mockResolvedValue(null);
    const added = await carryOverSeason(CAPPED_GAME, "sage", christmasCarryOverKinds({ gifts: 999, treats: 4 }), NOW);
    expect(added).toBe(true);
    expect(mocks.catchCreateMany.mock.calls[0][0].data).toEqual([
      expect.objectContaining({ kind: "gifts", count: 150, source: "carry-over", season: "christmas" }),
      expect.objectContaining({ kind: "gingerbread", count: 4, source: "carry-over" })
    ]);
    expect(mocks.scoreUpsert.mock.calls[0][0].create.counts).toEqual({ gifts: 150, gingerbread: 4, cocoa: 0, stars: 0 });
  });

  it("does nothing the second time", async () => {
    mocks.catchFindFirst.mockResolvedValue({ id: "earlier" });
    expect(await carryOverSeason(CAPPED_GAME, "sage", { gifts: 5 }, NOW)).toBe(false);
    expect(mocks.catchCreateMany).not.toHaveBeenCalled();
  });

  it("does nothing with nothing to bring", async () => {
    expect(await carryOverSeason(CHRISTMAS_GAME, "sage", { gifts: 0, gingerbread: -2 }, NOW)).toBe(false);
    expect(mocks.queryRaw).not.toHaveBeenCalled();
  });
});

describe("loadSeasonBoard", () => {
  it("ranks unflagged people and lists flagged ones apart, names only", async () => {
    mocks.scoreFindMany.mockResolvedValue([
      { userId: "a", flaggedAt: null, counts: { gifts: 3, stars: 1 }, bonus: 0, user: { name: "Abby", nickname: null } },
      { userId: "o", flaggedAt: null, counts: { gifts: 9 }, bonus: 0, user: { name: "Otto", nickname: " Ot " } },
      { userId: "s", flaggedAt: new Date(), counts: { gifts: 50 }, bonus: 0, user: { name: "Sage", nickname: null } }
    ]);
    const board = await loadSeasonBoard(CHRISTMAS_GAME, NOW);
    expect(board.year).toBe(2026);
    expect(board.rows.map((row) => [row.name, row.total, row.rank])).toEqual([
      ["Ot", 9, 1],
      ["Abby", 8, 2]
    ]);
    expect(board.disqualified.map((row) => row.name)).toEqual(["Sage"]);
  });
});
