import { describe, expect, it } from "vitest";
import { DEFAULT_INTERVIEW_SLOTS, interviewSlotsFromDays } from "@/src/lib/applications/interviews";
import { roundTemplate } from "@/src/lib/applications/templates";
import { CHRISTMAS_CONTEST, christmasContestFor, christmasContestFrom } from "@/src/lib/christmas-board";
import { christmasSlackPostTimes } from "@/src/lib/christmas-slack";
import { holidayContests } from "@/src/lib/holiday-contests";
import { DEFAULT_EVENTS_POLICY, eventsPolicySchema } from "@/src/lib/policy/events-policy";
import { spiritWeekCrewRoles, spiritWeekRecapToss, spiritWeekTheme } from "@/src/lib/spirit-week";
import { HARVEST_CONTEST, harvestContestFor, harvestContestFrom, isLeaderboardOpen } from "@/src/lib/thanksgiving-board";
import { harvestHourFromSeed, HARVEST_HOUR_WINDOW, inHarvestHourWindow } from "@/src/lib/thanksgiving-harvest-hour";
import { harvestSlackPostTimes, slackPostTimesOn } from "@/src/lib/thanksgiving-slack";

const pacific = (iso: string) => new Date(iso).toISOString();

describe("Spirit Week from the events policy", () => {
  const spiritWeek = eventsPolicySchema.parse({
    spiritWeek: {
      days: [
        { date: "2027-10-04", theme: "Pajama day" },
        { date: "2027-10-05", theme: "Twin day" }
      ],
      brunchFilmerDates: ["2027-10-05"],
      nightRallyDate: null
    }
  }).spiritWeek;

  it("uses the configured days, brunch days and night rally", () => {
    expect(spiritWeekTheme("2027-10-04", spiritWeek)).toBe("Pajama day");
    expect(spiritWeekTheme("2026-10-05", spiritWeek)).toBeNull();
    expect(spiritWeekCrewRoles("2027-10-05", spiritWeek)).toEqual(["Brunch Filmers", "Lunch Filmers", "Editors"]);
    expect(spiritWeekRecapToss("Spirit Week Day 2 Recap", spiritWeek)).toContain("Twin day");
  });

  it("defaults to 2026", () => {
    expect(spiritWeekTheme("2026-10-06")).toBe("Salad dressing");
    expect(spiritWeekCrewRoles("2026-10-07")).toEqual(["Lunch Filmers", "Night Rally Filmers", "Editors"]);
  });
});

describe("interview days", () => {
  it("default to the 14 slots of Mar 4–16 2027", () => {
    expect(DEFAULT_INTERVIEW_SLOTS).toHaveLength(14);
    expect(DEFAULT_INTERVIEW_SLOTS[0]).toEqual({ id: "s1", date: "2027-03-04", time: "" });
    expect(DEFAULT_INTERVIEW_SLOTS[13]).toEqual({ id: "s14", date: "2027-03-16", time: "" });
    expect(interviewSlotsFromDays(DEFAULT_EVENTS_POLICY.interviewDays)).toEqual(DEFAULT_INTERVIEW_SLOTS);
  });

  it("a new producer round starts from the configured days, moving earlier years to the round's year", () => {
    const now = new Date("2027-12-01T20:00:00Z"); // the 2028–29 application
    const configured = roundTemplate("producer", now, [{ date: "2028-03-06", count: 2 }]).config.interviewSlots;
    expect(configured.map((slot) => slot.date)).toEqual(["2028-03-06", "2028-03-06"]);
    const stale = roundTemplate("producer", now).config.interviewSlots;
    expect(stale[0].date).toBe("2028-03-04");
    expect(roundTemplate("producer", new Date("2026-12-01T20:00:00Z")).config.interviewSlots).toEqual(DEFAULT_INTERVIEW_SLOTS);
  });
});

describe("holiday contests from the events policy", () => {
  it("defaults equal the 2026 contests", () => {
    expect(HARVEST_CONTEST).toMatchObject({
      year: 2026,
      closesAt: new Date("2026-11-05T23:59:59.999-08:00"),
      closesLabel: "11:59 PM Thu, Nov 5",
      hiddenLabel: "11:00 PM",
      revealLabel: "8:00 AM Fri, Nov 6",
      prizeCycle: 2,
      prizeDays: 2
    });
    expect(CHRISTMAS_CONTEST).toMatchObject({
      year: 2026,
      opensAt: new Date("2026-11-28T00:00:00-08:00"),
      closesLabel: "11:59 PM Fri, Dec 11",
      revealLabel: "8:00 AM Sat, Dec 12",
      prizeDays: 1
    });
    expect(HARVEST_HOUR_WINDOW).toEqual({ from: new Date("2026-11-05T16:00:00-08:00"), to: new Date("2026-11-05T20:00:00-08:00") });
  });

  it("next year's contest runs by editing its dates", () => {
    const contests = eventsPolicySchema.parse({
      contests: {
        thanksgiving: {
          closesAt: "2027-11-18T23:59:59.999-08:00",
          hiddenFrom: "2027-11-18T23:00:00-08:00",
          revealAt: "2027-11-19T08:00:00-08:00",
          harvestHourFrom: "2027-11-18T16:00:00-08:00",
          harvestHourTo: "2027-11-18T20:00:00-08:00"
        }
      }
    }).contests;
    const { thanksgiving } = holidayContests(contests);
    expect(thanksgiving.year).toBe(2027);
    expect(thanksgiving.closesLabel).toBe("11:59 PM Thu, Nov 18");
    const nov2027 = new Date("2027-11-10T20:00:00Z");
    expect(harvestContestFor(nov2027)).toBeNull();
    expect(harvestContestFor(nov2027, thanksgiving)).toBe(thanksgiving);
    expect(isLeaderboardOpen(nov2027, thanksgiving)).toBe(true);
    const hour = harvestHourFromSeed(123_456, thanksgiving.harvestHourWindow);
    expect(inHarvestHourWindow(hour.startsAt, thanksgiving.harvestHourWindow)).toBe(true);
    expect(hour.endsAt.getTime()).toBeLessThanOrEqual(thanksgiving.harvestHourWindow.to.getTime());
    expect(holidayContests(contests)).toBe(holidayContests(contests));
  });

  it("christmas reads its configured year", () => {
    const contest = christmasContestFrom({ ...DEFAULT_EVENTS_POLICY.contests.christmas, closesAt: "2027-12-10T23:59:59.999-08:00" });
    expect(christmasContestFor(new Date("2027-12-05T20:00:00Z"), contest)).toBe(contest);
    expect(christmasContestFor(new Date("2027-12-05T20:00:00Z"))).toBeNull();
    expect(harvestContestFrom(DEFAULT_EVENTS_POLICY.contests.thanksgiving)).toEqual(HARVEST_CONTEST);
  });
});

describe("holiday Slack post times", () => {
  it("Thanksgiving 2026: Nov 1–5 at midnight, 6, 9, noon, 3, 6 and 9 PM, then the reveal (the old crons)", () => {
    const times = harvestSlackPostTimes();
    expect(times).toHaveLength(36);
    expect(times[0].toISOString()).toBe(pacific("2026-11-01T00:00:00-07:00"));
    expect(times[34].toISOString()).toBe(pacific("2026-11-05T21:00:00-08:00"));
    expect(times[35]).toEqual(HARVEST_CONTEST.revealAt);
    expect(slackPostTimesOn("2026-11-01", times).map((at) => at.toISOString())).toEqual([
      pacific("2026-11-01T00:00:00-07:00"),
      pacific("2026-11-01T06:00:00-08:00"),
      pacific("2026-11-01T09:00:00-08:00"),
      pacific("2026-11-01T12:00:00-08:00"),
      pacific("2026-11-01T15:00:00-08:00"),
      pacific("2026-11-01T18:00:00-08:00"),
      pacific("2026-11-01T21:00:00-08:00")
    ]);
    expect(slackPostTimesOn("2026-11-06", times)).toEqual([HARVEST_CONTEST.revealAt]);
  });

  it("Christmas 2026: noon Dec 1, 4, 7 and 10, then the reveal (the old crons)", () => {
    expect(christmasSlackPostTimes().map((at) => at.toISOString())).toEqual([
      pacific("2026-12-01T12:00:00-08:00"),
      pacific("2026-12-04T12:00:00-08:00"),
      pacific("2026-12-07T12:00:00-08:00"),
      pacific("2026-12-10T12:00:00-08:00"),
      pacific("2026-12-12T08:00:00-08:00")
    ]);
    expect(slackPostTimesOn("2026-12-08", christmasSlackPostTimes())).toEqual([]);
  });
});
