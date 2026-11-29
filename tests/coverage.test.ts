import { describe, expect, it } from "vitest";
import {
  COVERAGE_GAP_MONTHS,
  buildCoverageMap,
  buildCoverageTagMessages,
  coverageGapsForIdeas,
  coverageTagHash,
  coverageTagText,
  formatMonthsSince,
  monthsBetween,
  parseCoverageTagReply,
  schoolYearLabel,
  schoolYearOf,
  type CoverageStoryView,
  type CoverageTagInput
} from "@/src/lib/coverage";
import { COVERAGE_GROUPS, coverageGroup, isInSeason } from "@/src/lib/coverage-groups";

// Nov 28, 2026, Pacific afternoon: the 2026–27 school year, football in season, baseball not.
const now = new Date("2026-11-28T22:00:00Z");

function story(id: string, groups: string[], storyDate: string, overrides: Partial<CoverageStoryView> = {}): CoverageStoryView {
  return { id, source: "website", title: `Story ${id}`, url: null, storyDate, inProgress: false, groups, ...overrides };
}

function group(map: ReturnType<typeof buildCoverageMap>, id: string) {
  const found = map.areas.flatMap((area) => area.groups).find((entry) => entry.id === id);
  if (!found) throw new Error(`no group ${id}`);
  return found;
}

describe("school years", () => {
  it("starts the school year in August, Pacific time", () => {
    expect(schoolYearOf(new Date("2026-08-01T08:00:00Z"))).toBe(2026);
    // 11 PM on July 31 in Palo Alto is still the old year.
    expect(schoolYearOf(new Date("2026-08-01T06:00:00Z"))).toBe(2025);
    expect(schoolYearOf(new Date("2027-03-10T12:00:00Z"))).toBe(2026);
    expect(schoolYearLabel(2026)).toBe("2026–27");
  });

  it("counts calendar months between two dates", () => {
    expect(monthsBetween(new Date("2026-07-31T20:00:00Z"), now)).toBe(4);
    expect(monthsBetween(new Date("2026-11-01T20:00:00Z"), now)).toBe(0);
  });
});

describe("the taxonomy", () => {
  it("has unique ids and a season for every team sport", () => {
    expect(new Set(COVERAGE_GROUPS.map((entry) => entry.id)).size).toBe(COVERAGE_GROUPS.length);
    const football = coverageGroup("football")!;
    expect(isInSeason(football, 10)).toBe(true);
    expect(isInSeason(football, 3)).toBe(false);
    expect(isInSeason(coverageGroup("theatre")!, 3)).toBe(true);
  });
});

describe("buildCoverageMap", () => {
  const stories = [
    story("a", ["football"], "2026-10-15T19:00:00Z"),
    story("b", ["football", "spirit"], "2026-10-20T19:00:00Z"),
    story("c", ["theatre"], "2025-11-10T19:00:00Z"),
    story("d", ["music"], "2026-12-05T19:00:00Z", { source: "package", inProgress: true }),
    story("e", [], "2026-09-01T19:00:00Z")
  ];

  it("lays out August to June and marks the months still ahead", () => {
    const map = buildCoverageMap(stories, "year", now);
    expect(map.columns.map((column) => column.label)).toEqual(["Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar", "Apr", "May", "Jun"]);
    expect(map.columns.filter((column) => column.future).map((column) => column.label)[0]).toBe("Dec");
  });

  it("counts aired stories per month, with in-the-works packages apart", () => {
    const map = buildCoverageMap(stories, "year", now);
    const football = group(map, "football");
    expect(football.cells[2]).toBe(2);
    expect(football).toMatchObject({ count: 2, total: 2, isGap: false, monthsSince: 1 });
    const music = group(map, "music");
    expect(music).toMatchObject({ count: 0, inProgress: 1, isGap: false });
    expect(music.pendingCells[4]).toBe(1);
  });

  it("calls a group a gap after the gap months or when never covered, and leaves off-season teams off the gap list", () => {
    const map = buildCoverageMap(stories, "year", now);
    const theatre = group(map, "theatre");
    expect(theatre).toMatchObject({ isGap: true, count: 0, total: 1, monthsSince: 12 });
    expect(group(map, "baseball-softball")).toMatchObject({ isGap: true, offSeason: true, monthsSince: null });
    expect(map.gaps.some((gap) => gap.id === "baseball-softball")).toBe(false);
    // Never-covered groups come before one covered a year ago.
    const ids = map.gaps.map((gap) => gap.id);
    expect(ids.indexOf("theatre")).toBeGreaterThan(ids.indexOf("dance"));
    expect(COVERAGE_GAP_MONTHS).toBe(4);
  });

  it("totals this year's tagged stories and counts the untagged ones", () => {
    const map = buildCoverageMap(stories, "year", now);
    expect(map.totals).toMatchObject({ stories: 2, covered: 2, inProgress: 1, untagged: 1 });
  });

  it("uses one column per school year in the all-years view", () => {
    const map = buildCoverageMap(stories, "years", now);
    expect(map.columns.map((column) => column.label)).toEqual(["2025–26", "2026–27"]);
    expect(group(map, "theatre").cells).toEqual([1, 0]);
    expect(group(map, "theatre").count).toBe(1);
  });

  it("hands the ideas prompt the in-season gaps, most overdue first", () => {
    const gaps = coverageGapsForIdeas(stories, now);
    expect(gaps.length).toBe(8);
    expect(gaps.every((gap) => gap.lastCovered === null)).toBe(true);
    expect(gaps.map((gap) => gap.id)).not.toContain("football");
  });
});

describe("tagging", () => {
  const inputs: CoverageTagInput[] = [
    { key: "website:1", title: "Paly football", text: "Paly football", storyDate: now, source: "website" },
    { key: "website:2", title: "Molly Tea", text: "Molly Tea", storyDate: now, source: "website" },
    { key: "package:3", title: "Late", text: "Late", storyDate: now, source: "package" }
  ];

  it("lists the stories, numbered, as data", () => {
    const { system, user } = buildCoverageTagMessages(inputs);
    expect(system).toContain("football: Football");
    expect(user.split("\n")[1]).toMatch(/^2\. \[Nov 2026\] Molly Tea$/);
  });

  it("keeps only real group ids, at most three, and leaves skipped stories untagged", () => {
    const reply = `Sure! {"tags":[{"n":1,"groups":["Football","made-up","athletics","spirit","cheer"]},{"n":"2","groups":["local-business"]},{"n":9,"groups":["music"]}]}`;
    const tags = parseCoverageTagReply(reply, inputs);
    expect(tags.get("website:1")).toEqual(["football", "athletics", "spirit"]);
    expect(tags.get("website:2")).toEqual(["local-business"]);
    expect(tags.has("package:3")).toBe(false);
  });

  it("throws on a reply that isn't the JSON shape", () => {
    expect(() => parseCoverageTagReply("no json here", inputs)).toThrow(/expected JSON/);
  });

  it("re-tags when the text changes", () => {
    expect(coverageTagHash("a")).toBe(coverageTagHash("a"));
    expect(coverageTagHash("a")).not.toBe(coverageTagHash("b"));
    expect(coverageTagText(["  Topic ", "Topic", null, "Toss\nline"])).toBe("Topic — Toss line");
  });
});

describe("formatMonthsSince", () => {
  it("reads as plain words", () => {
    expect(formatMonthsSince(null)).toBe("Never covered");
    expect(formatMonthsSince(0)).toBe("This month");
    expect(formatMonthsSince(1)).toBe("Last month");
    expect(formatMonthsSince(7)).toBe("7 months ago");
    expect(formatMonthsSince(30)).toBe("2 years ago");
  });
});
