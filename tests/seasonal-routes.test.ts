import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  role: "STUDENT" as string | null,
  settle: vi.fn(),
  contest: vi.fn(),
  review: vi.fn(),
  board: vi.fn(),
  counts: vi.fn(),
  record: vi.fn(),
  carry: vi.fn()
}));

vi.mock("@/src/lib/auth", () => ({
  requireUserId: async () => "abby",
  syncUserProfile: async () => ({ email: "abby@example.edu" })
}));
vi.mock("@/src/lib/platform-admin", () => ({ getPlatformAccess: async () => ({ role: mocks.role }) }));
vi.mock("@/src/server/native-push-devices", () => ({ requireRealUserId: async () => "abby" }));
vi.mock("@/src/server/extension-requests", () => ({
  mayGrantExtensions: (role: string | null) => role === "SUPER_ADMIN" || role === "EXECUTIVE_PRODUCER"
}));
vi.mock("@/src/server/holiday-contests", async () => ({
  getHolidayContests: async () => (await import("@/src/lib/holiday-contests")).holidayContests()
}));
vi.mock("@/src/server/christmas", () => ({
  settleChristmasContest: mocks.settle,
  loadChristmasContest: mocks.contest,
  loadChristmasReviewRows: mocks.review
}));
vi.mock("@/src/server/seasonal-scores", () => ({
  loadSeasonBoard: mocks.board,
  loadSeasonCounts: mocks.counts,
  recordSeasonCatches: mocks.record,
  carryOverSeason: mocks.carry
}));

import { GET as getChristmas, POST as postChristmas } from "@/app/api/christmas/route";
import { GET as getHalloween, POST as postHalloween } from "@/app/api/halloween/route";

let ip = 0;
function post(url: string, body: unknown) {
  ip += 1;
  return new Request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": `10.0.0.${ip}` },
    body: JSON.stringify(body)
  });
}

const BOARD = {
  year: 2026,
  rows: [{ userId: "abby", name: "Abby", gifts: 3, gingerbread: 1, cocoa: 0, stars: 1, bonus: 0, total: 9, rank: 1 }],
  disqualified: []
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.role = "STUDENT";
  mocks.board.mockResolvedValue(BOARD);
  mocks.contest.mockResolvedValue(null);
  mocks.review.mockResolvedValue([]);
  mocks.counts.mockResolvedValue({ gifts: 3, gingerbread: 1, cocoa: 0, stars: 1 });
  mocks.record.mockResolvedValue({ accepted: 1, rejected: 0 });
});

afterEach(() => vi.useRealTimers());

describe("GET /api/christmas", () => {
  it("answers the Thanksgiving-shaped board while it is public", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-05T12:00:00-08:00"));
    const body = await (await getChristmas()).json();
    expect(body.data).toEqual({
      ...BOARD,
      hidden: false,
      viewerId: "abby",
      viewerTotal: 9,
      viewerCounts: { gifts: 3, gingerbread: 1, cocoa: 0, stars: 1 },
      contest: { closesAt: "2026-12-12T07:59:59.999Z", prizeDays: 1, phase: "open", result: null },
      review: null
    });
  });

  it("hides the rows in the dark hour, but keeps the viewer's own points", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-11T23:30:00-08:00"));
    const body = await (await getChristmas()).json();
    expect(body.data).toMatchObject({ rows: [], disqualified: [], hidden: true, viewerTotal: 9, contest: { phase: "blind" } });
  });

  it("still shows the super admin the board in the dark hour", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-11T23:30:00-08:00"));
    mocks.role = "SUPER_ADMIN";
    const body = await (await getChristmas()).json();
    expect(body.data.hidden).toBe(false);
    expect(body.data.rows).toHaveLength(1);
    expect(body.data.review).toEqual([]);
  });
});

describe("POST /api/christmas", () => {
  it("records catches and the carry-over in season, answering the viewer's points", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-05T12:00:00-08:00"));
    const now = Date.now();
    const response = await postChristmas(
      post("https://portal.example.edu/api/christmas", {
        catches: [{ kind: "stars", at: now - 1_000, age: 900 }],
        sentAt: now,
        automation: false,
        carryOver: { gifts: 12, treats: 4 }
      })
    );
    expect(response.status).toBe(200);
    expect((await response.json()).data).toEqual({ accepted: 1, rejected: 0, total: 9, counts: { gifts: 3, gingerbread: 1, cocoa: 0, stars: 1 } });
    expect(mocks.carry).toHaveBeenCalledWith(expect.objectContaining({ season: "christmas" }), "abby", { gifts: 12, gingerbread: 4 }, expect.any(Date));
    expect(mocks.settle).toHaveBeenCalled();
  });

  it("refuses catches out of season and unknown kinds", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-20T12:00:00-08:00"));
    const off = await postChristmas(post("https://portal.example.edu/api/christmas", { catches: [{ kind: "gifts", at: 1, age: 500 }] }));
    expect(off.status).toBe(400);
    vi.setSystemTime(new Date("2026-12-05T12:00:00-08:00"));
    const bad = await postChristmas(post("https://portal.example.edu/api/christmas", { catches: [{ kind: "sleigh", at: 1, age: 500 }] }));
    expect(bad.status).toBe(400);
    expect(mocks.record).not.toHaveBeenCalled();
  });
});

describe("/api/halloween", () => {
  it("GET answers the real user's counts", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-26T12:00:00-08:00"));
    mocks.counts.mockResolvedValue({ pumpkins: 7, candy: 30 });
    expect((await (await getHalloween()).json()).data).toEqual({ year: 2026, pumpkins: 7, candy: 30 });
  });

  it("POST counts only in season", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-10-20T12:00:00-07:00"));
    mocks.counts.mockResolvedValue({ pumpkins: 8, candy: 30 });
    const now = Date.now();
    const inSeason = await postHalloween(
      post("https://portal.example.edu/api/halloween", { catches: [{ kind: "pumpkins", at: now, age: 800 }], sentAt: now, carryOver: { smashed: 3, candy: 1 } })
    );
    expect(inSeason.status).toBe(200);
    expect((await inSeason.json()).data).toEqual({ accepted: 1, rejected: 0, year: 2026, pumpkins: 8, candy: 30 });
    expect(mocks.carry).toHaveBeenCalledWith(expect.objectContaining({ season: "halloween" }), "abby", { pumpkins: 3, candy: 1 }, expect.any(Date));

    vi.setSystemTime(new Date("2026-11-26T12:00:00-08:00"));
    const late = await postHalloween(post("https://portal.example.edu/api/halloween", { catches: [{ kind: "candy", at: now, age: 800 }] }));
    expect(late.status).toBe(400);
    expect(mocks.record).toHaveBeenCalledTimes(1);
  });
});
