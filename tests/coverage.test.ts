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
import { COVERAGE_GROUPS, coverageGroup } from "@/src/lib/coverage-groups";
import { coverageWhen, isActive, months, moment, upcomingMoments } from "@/src/lib/coverage-timing";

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
  it("has unique ids, and every team has a season", () => {
    expect(new Set(COVERAGE_GROUPS.map((entry) => entry.id)).size).toBe(COVERAGE_GROUPS.length);
    expect(COVERAGE_GROUPS.filter((entry) => entry.team).every((entry) => entry.active?.length)).toBe(true);
    const football = coverageGroup("football")!;
    expect(isActive(football, 10)).toBe(true);
    expect(isActive(football, 3)).toBe(false);
    expect(isActive(coverageGroup("music")!, 3)).toBe(true);
  });
});

describe("timing", () => {
  it("spans months across the new year", () => {
    expect(months("Nov", "Feb")).toEqual([10, 11, 0, 1]);
    expect(months("Aug", "Aug")).toEqual([7]);
  });

  it("says why a group matters this month", () => {
    const play = { active: months("Aug", "May"), moments: [moment("Dec", "Play-in-a-Day"), moment("Apr", "Spamalot")] };
    expect(coverageWhen(play, 11)).toEqual({ urgency: 0, note: "Now: Play-in-a-Day" });
    expect(coverageWhen(play, 10)).toEqual({ urgency: 0, note: "Dec: Play-in-a-Day" });
    expect(coverageWhen({ active: months("Feb", "May"), team: true }, 10)).toEqual({ urgency: 3, note: "Season starts in Feb" });
    expect(coverageWhen({ active: months("Feb", "May"), team: true }, 2)).toEqual({ urgency: 0, note: "In season now" });
    expect(coverageWhen({ moments: [moment("Jan", "Winter Rally")] }, 11)).toEqual({ urgency: 1, note: "Jan: Winter Rally" });
    expect(coverageWhen({}, 4)).toEqual({ urgency: 2, note: null });
  });

  it("lists moments in the next two months, soonest first, across the new year", () => {
    const timing = { moments: [moment("Feb", "B"), moment("Jan", "A"), moment("Apr", "C")] };
    expect(upcomingMoments(timing, 11).map((entry) => entry.label)).toEqual(["A", "B"]);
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
    expect(group(map, "baseball")).toMatchObject({ isGap: true, monthsSince: null, when: { urgency: 3, note: "Season starts in Feb" } });
    expect(map.gaps.some((gap) => gap.id === "baseball")).toBe(false);
    // Happening now first: theatre has Play-in-a-Day in December, the next month.
    const ids = map.gaps.map((gap) => gap.id);
    expect(ids.indexOf("theatre")).toBeLessThan(ids.indexOf("english"));
    expect(map.gaps.slice(0, 5).every((gap) => gap.when.urgency === 0)).toBe(true);
    expect(COVERAGE_GAP_MONTHS).toBe(4);
  });

  it("puts campus areas first and sports last, with what's happening now at the top of each area", () => {
    const map = buildCoverageMap(stories, "year", now);
    expect(map.areas[0].area).toBe("school");
    expect(map.areas.at(-1)?.area).toBe("sports");
    const sports = map.areas.at(-1)!.groups;
    const urgencies = sports.map((entry) => entry.when.urgency);
    expect(urgencies).toEqual([...urgencies].sort((a, b) => a - b));
    expect(sports.at(-1)?.when.urgency).toBe(3);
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

  it("hands the ideas prompt the gaps happening now, with their timing and angles", () => {
    const gaps = coverageGapsForIdeas(stories, now);
    expect(gaps.length).toBe(8);
    expect(gaps.map((gap) => gap.id)).not.toContain("football");
    expect(gaps.every((gap) => gap.note)).toBe(true);
    expect(gaps[0].angles?.length).toBeGreaterThan(0);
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
