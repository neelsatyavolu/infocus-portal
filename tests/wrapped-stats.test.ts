import { describe, expect, it } from "vitest";
import { buildCastNameDirectory, castNameMatchesUser } from "@/src/lib/cast-name-directory";
import {
  busiestFrom,
  catchDetail,
  fastestApprovalMinutes,
  isAired,
  isLateHour,
  pacificDayHour,
  readRoleMap,
  showCrewStats,
  type ShowDay,
  topWord
} from "@/src/server/wrapped-helpers";

describe("topWord", () => {
  it("picks the most common meaningful word, ignoring case, punctuation and stopwords", () => {
    expect(topWord(["The AUDIO is quiet.", "Fix the audio, please!", "audio levels? also b-roll"])).toBe("audio");
  });

  it("ignores short words, stopwords, links and @-mentions", () => {
    expect(topWord(["@Abby this is so so so good", "see https://example.edu/lighting lighting"])).toBe("lighting");
    expect(topWord(["ok so it is a go"])).toBeNull();
    expect(topWord([])).toBeNull();
  });

  it("breaks ties alphabetically", () => {
    expect(topWord(["zoom framing", "framing zoom"])).toBe("framing");
  });
});

describe("pacificDayHour", () => {
  it("reads weekday (Monday = 0) and hour in Pacific time", () => {
    // Tue Dec 15 2026 05:30 UTC = Mon Dec 14 21:30 PST
    expect(pacificDayHour(new Date("2026-12-15T05:30:00Z"))).toEqual({ day: 0, hour: 21 });
    // Sun Sep 6 2026 19:00 UTC = Sun 12:00 PDT
    expect(pacificDayHour(new Date("2026-09-06T19:00:00Z"))).toEqual({ day: 6, hour: 12 });
    // Midnight Pacific reads as hour 0, not 24
    expect(pacificDayHour(new Date("2026-12-15T08:00:00Z"))).toEqual({ day: 1, hour: 0 });
  });
});

describe("isLateHour", () => {
  it("covers 9 PM through 3 AM", () => {
    expect([20, 21, 23, 0, 3, 4].map(isLateHour)).toEqual([false, true, true, true, true, false]);
  });
});

describe("busiestFrom", () => {
  it("is null with fewer than 10 timestamps", () => {
    expect(busiestFrom(Array.from({ length: 9 }, () => new Date("2026-10-01T18:00:00Z")))).toBeNull();
  });

  it("builds the Pacific weekday histogram, busiest hour and late share", () => {
    const wednesdayNight = Array.from({ length: 6 }, () => new Date("2026-10-08T05:15:00Z")); // Wed Oct 7, 22:15 PDT
    const fridayAfternoon = Array.from({ length: 4 }, () => new Date("2026-10-09T22:00:00Z")); // Fri Oct 9, 15:00 PDT
    const result = busiestFrom([...wednesdayNight, ...fridayAfternoon]);
    expect(result).toEqual({ day: 2, hour: 22, byDay: [0, 0, 6, 0, 4, 0, 0], lateShare: 0.6, total: 10 });
  });
});

describe("show crew stats with cast-name matching", () => {
  const users = [
    { id: "u1", name: "Abby Lane", nickname: null, email: null },
    { id: "u2", name: "Abby Moss", nickname: null, email: null },
    { id: "u3", name: "Otto Reyes", nickname: null, email: null }
  ];
  const directory = buildCastNameDirectory(users);
  const isAbbyLane = (name: string) => castNameMatchesUser(directory, "u1", name);

  it("matches the display name the show-roles dropdowns use", () => {
    expect(isAbbyLane("Abby Lane")).toBe(true);
    expect(isAbbyLane("Abby Moss")).toBe(false);
    expect(castNameMatchesUser(directory, "u3", "Otto")).toBe(true);
  });

  it("counts distinct crewed shows, the top role and anchored shows", () => {
    const days: ShowDay[] = [
      { date: "2026-09-01", assignments: { Director: "Abby Lane", Audio: "Otto" }, anchors: [] },
      { date: "2026-09-02", assignments: { Director: "Abby Lane", Camera: "Abby Lane" }, anchors: ["Abby Lane", "Otto"] },
      { date: "2026-09-03", assignments: { Camera: "Abby Moss" }, anchors: ["Abby Lane"] }
    ];
    expect(showCrewStats(days, isAbbyLane)).toEqual({ crewed: 2, topRole: "Director", anchored: 2 });
    expect(showCrewStats([], isAbbyLane)).toEqual({ crewed: 0, topRole: null, anchored: 0 });
  });

  it("reads assignment JSON defensively", () => {
    expect(readRoleMap({ Director: "Sage", Audio: "", Camera: 3 })).toEqual({ Director: "Sage" });
    expect(readRoleMap(["Sage"])).toEqual({});
    expect(readRoleMap(null)).toEqual({});
  });
});

describe("catchDetail", () => {
  it("lists the two kinds caught most, singular when one", () => {
    const labels = {
      leaves: { one: "leaf", many: "leaves" },
      pies: { one: "pie", many: "pies" },
      goldenLeaves: { one: "golden leaf", many: "golden leaves" }
    };
    expect(catchDetail({ leaves: 0, pies: 88, goldenLeaves: 3 }, labels)).toBe("88 pies, 3 golden leaves");
    expect(catchDetail({ leaves: 1, pies: 0, goldenLeaves: 0 }, labels)).toBe("1 leaf");
  });
});

describe("isAired", () => {
  it("needs a queue entry with a show date on or before today", () => {
    const queued = new Date("2026-10-01T00:00:00Z");
    expect(isAired({ queuedForAirAt: queued, queuedForShowDate: "2026-10-05" }, "2026-12-14")).toBe(true);
    expect(isAired({ queuedForAirAt: queued, queuedForShowDate: "2026-12-14" }, "2026-12-14")).toBe(true);
    expect(isAired({ queuedForAirAt: queued, queuedForShowDate: "2026-12-16" }, "2026-12-14")).toBe(false);
    expect(isAired({ queuedForAirAt: queued, queuedForShowDate: null }, "2026-12-14")).toBe(false);
    expect(isAired({ queuedForAirAt: null, queuedForShowDate: "2026-10-05" }, "2026-12-14")).toBe(false);
  });
});

describe("fastestApprovalMinutes", () => {
  it("measures from the latest upload before each approval", () => {
    const approvals = [
      { at: new Date("2026-10-01T12:00:00Z"), submittedAt: [new Date("2026-10-01T10:00:00Z"), new Date("2026-10-01T11:30:00Z")] },
      { at: new Date("2026-10-02T12:00:00Z"), submittedAt: [new Date("2026-10-02T11:48:00Z"), new Date("2026-10-02T13:00:00Z")] }
    ];
    expect(fastestApprovalMinutes(approvals)).toBe(12);
  });

  it("is null when nothing was uploaded before an approval", () => {
    expect(fastestApprovalMinutes([{ at: new Date("2026-10-01T12:00:00Z"), submittedAt: [new Date("2026-10-02T00:00:00Z")] }])).toBeNull();
    expect(fastestApprovalMinutes([])).toBeNull();
  });
});
