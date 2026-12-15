import { beforeAll, describe, expect, it } from "vitest";
import {
  canOpenWrapped,
  isWrappedReleased,
  kindTopWord,
  WRAPPED_CLOSES_AT,
  WRAPPED_RELEASE_AT,
  wrappedArchetype,
  wrappedHeadlines,
  wrappedTrackFor
} from "@/src/lib/wrapped";
import { buildWrappedSlides } from "@/src/lib/wrapped-slides";
import type { WrappedData, WrappedStats } from "@/src/lib/wrapped-types";

function stats(overrides: Partial<WrappedStats> = {}): WrappedStats {
  return {
    packages: { count: 0, aired: 0, items: [] },
    uploads: { count: 0, versions: 0, mostVersions: null },
    feedbackReceived: { count: 0, topWord: null, mentions: 0 },
    notesGiven: { count: 0, topWord: null, stagesReviewed: 0, groups: 0, fastestApprovalMinutes: null },
    shows: { crewed: 0, topRole: null, anchored: 0 },
    livestreams: { hours: 0, managed: 0, isManager: false, requiredHours: 8 },
    busiest: null,
    holidays: [],
    packageOfCycle: null,
    exec: null,
    ...overrides
  };
}

function data(track: WrappedData["track"], s: WrappedStats): WrappedData {
  return { ...s, track, firstName: "Abby", semesterLabel: "Semester 1", rangeLabel: "Aug 13 – Dec 18, 2026", asOfLabel: "Dec 15", archetype: wrappedArchetype(track, s) };
}

describe("Wrapped release gate", () => {
  const before = new Date(WRAPPED_RELEASE_AT.getTime() - 1000);
  it("opens at 12:00 PM Pacific on Dec 15", () => {
    expect(WRAPPED_RELEASE_AT.toISOString()).toBe("2026-12-15T20:00:00.000Z");
    expect(isWrappedReleased(before)).toBe(false);
    expect(isWrappedReleased(WRAPPED_RELEASE_AT)).toBe(true);
    expect(isWrappedReleased(WRAPPED_CLOSES_AT)).toBe(false);
  });
  it("lets only the super admin in early; the adviser waits like everyone else", () => {
    expect(canOpenWrapped("SUPER_ADMIN", before)).toBe(true);
    expect(canOpenWrapped("ADVISER", before)).toBe(false);
    expect(canOpenWrapped("EXECUTIVE_PRODUCER", before)).toBe(false);
    expect(canOpenWrapped(null, before)).toBe(false);
    expect(canOpenWrapped(null, WRAPPED_RELEASE_AT)).toBe(true);
    expect(canOpenWrapped("SUPER_ADMIN", WRAPPED_CLOSES_AT)).toBe(false);
  });
  it("gives the adviser and super admin the exec slides", () => {
    expect(wrappedTrackFor("ADVISER")).toBe("exec");
    expect(wrappedTrackFor("SUPER_ADMIN")).toBe("exec");
    expect(wrappedTrackFor("EXECUTIVE_PRODUCER")).toBe("exec");
    expect(wrappedTrackFor("ASSOCIATE_PRODUCER")).toBe("producer");
    expect(wrappedTrackFor(null)).toBe("reporter");
  });
});

describe("wrappedArchetype", () => {
  it("picks by the stats with good-news reasons", () => {
    expect(wrappedArchetype("exec", stats()).key).toBe("showrunner");
    expect(wrappedArchetype("producer", stats({ notesGiven: { count: 20, topWord: null, stagesReviewed: 9, groups: 3, fastestApprovalMinutes: null } })).key).toBe("critic");
    const editor = wrappedArchetype("reporter", stats({ uploads: { count: 14, versions: 20, mostVersions: { title: "Robotics", versions: 4 } } }));
    expect(editor.key).toBe("editor");
    expect(editor.reasons).toEqual(["14 uploads this semester", "4 versions of one cut"]);
    expect(wrappedArchetype("reporter", stats({ shows: { crewed: 3, topRole: "Camera", anchored: 2 } })).key).toBe("anchor");
    expect(wrappedArchetype("reporter", stats({ packages: { count: 3, aired: 2, items: [] } })).key).toBe("closer");
    expect(wrappedArchetype("reporter", stats({ packages: { count: 1, aired: 0, items: [] } })).key).toBe("storyteller");
    expect(wrappedArchetype("reporter", stats()).key).toBe("newcomer");
    expect(wrappedArchetype("reporter", stats()).reasons).toEqual([]);
  });
});

describe("kindTopWord", () => {
  it("drops words that read as criticism", () => {
    expect(kindTopWord("redo")).toBeNull();
    expect(kindTopWord("Late")).toBeNull();
    expect(kindTopWord("lighting")).toBe("lighting");
    expect(kindTopWord(null)).toBeNull();
  });
});

describe("buildWrappedSlides", () => {
  it("skips everything that would show a zero, but always has intro, type and summary", () => {
    const slides = buildWrappedSlides(data("reporter", stats()));
    expect(slides.map((s) => s.id)).toEqual(["intro", "archetype", "summary"]);
  });

  it("never shows a holiday place below fifth, only points", () => {
    const s = stats({
      holidays: [
        { season: "halloween", rank: 2, players: 40, points: 300, detail: "212 candy", live: false },
        { season: "thanksgiving", rank: 17, players: 40, points: 88, detail: "88 pies", live: false },
        { season: "christmas", rank: 29, players: 40, points: 2, detail: "2 gifts", live: true }
      ]
    });
    const ranks = buildWrappedSlides(data("reporter", s)).find((x) => x.kind === "ranks");
    expect(ranks && ranks.kind === "ranks" ? ranks.items : []).toEqual([
      { name: "Halloween", value: "#2", detail: "212 candy · of 40" },
      { name: "Thanksgiving", value: "88", detail: "points · 88 pies" }
    ]);
    expect(wrappedHeadlines("reporter", s)).toContainEqual({ label: "Halloween", value: "#2" });
    expect(wrappedHeadlines("reporter", s).some((h) => h.value === "#17")).toBe(false);
  });

  it("leads producers with their groups and execs with their class; neighbours never share a color", () => {
    const producer = buildWrappedSlides(
      data("producer", stats({ notesGiven: { count: 30, topWord: "lighting", stagesReviewed: 12, groups: 4, fastestApprovalMinutes: 14 } }))
    );
    expect(producer.slice(0, 3).map((s) => s.id)).toEqual(["intro", "groups", "notes"]);
    const exec = buildWrappedSlides(
      data("exec", stats({ exec: { members: 40, packagesMade: 20, packagesAired: 14, finalCutsGraded: 60, potcCrowned: 3, showsPublished: 18 } }))
    );
    expect(exec.slice(0, 4).map((s) => s.id)).toEqual(["intro", "class", "graded", "published"]);
    for (const deck of [producer, exec]) {
      deck.slice(1).forEach((slide, i) => expect(slide.theme).not.toBe(deck[i]!.theme));
    }
    // No slide is just a number: every stat slide carries a picture.
    for (const slide of [...producer, ...exec].filter((x) => x.kind === "stat")) {
      expect(slide.kind === "stat" && slide.visual, slide.id).toBeTruthy();
    }
  });

  it("never compares livestream hours with the requirement", () => {
    const slides = buildWrappedSlides(data("reporter", stats({ livestreams: { hours: 3, managed: 0, isManager: false, requiredHours: 8 } })));
    const ls = slides.find((s) => s.id === "livestreams");
    expect(JSON.stringify(ls)).not.toMatch(/credit|required|8/);
  });
});

describe("wrapped share token", () => {
  beforeAll(() => {
    process.env.APP_AUTH_SECRET ||= "test-secret-for-wrapped";
  });
  it("round-trips and rejects tampering", async () => {
    const { createWrappedShareToken, verifyWrappedShareToken } = await import("@/src/server/wrapped-share-token");
    const token = createWrappedShareToken("user_abc123");
    expect(verifyWrappedShareToken(token)).toBe("user_abc123");
    expect(verifyWrappedShareToken(token.slice(0, -2) + "xx")).toBeNull();
    expect(verifyWrappedShareToken("bogus")).toBeNull();
    const [, sig] = token.split(".");
    expect(verifyWrappedShareToken(`${Buffer.from("user_other").toString("base64url")}.${sig}`)).toBeNull();
  });
});
