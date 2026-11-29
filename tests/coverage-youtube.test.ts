import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ read: vi.fn() }));
vi.mock("@/src/server/public-feed", () => ({ channelId: () => "UCabc123", youtubeRead: async () => m.read }));

import { storyTitleKeys } from "@/src/lib/coverage";
import { descriptionLead, isFullShowTitle, loadYoutubeCandidates, normalizeStoryTitle } from "@/src/server/coverage-youtube";

describe("isFullShowTitle", () => {
  it("drops full shows, livestream shells and bulletins in every format the channel has used", () => {
    for (const title of [
      "InFocus News | Friday, November 20th, 2026",
      "InFocus News I Tuesday, February 3rd, 2026",
      "InFocus Show | Thursday, September 11th, 2025",
      "InFocus News Season 23 Episode 22 Friday, May 7th, 2021",
      "infocus 8-18-17",
      "infocus 5 10 19",
      "infocus1-11",
      "2-27-17 infocus",
      "INFocus News Live Stream",
      "Live Stream - Infocus News - The Eyes and Ears of Palo Alto High School",
      "Monday, January 27th, 2020 - InFocus News",
      "Friday, January 24th, 2020",
      "BULLETIN 9-15"
    ]) expect(isFullShowTitle(title), title).toBe(true);
  });

  it("keeps stories, even ones that mention InFocus", () => {
    for (const title of [
      "PALY Varsity Girls' Volleyball Vs Cupertino",
      "Profile: Military Families at Paly",
      "Soul by Disney | InFocus Movie Review",
      "InFocus Semester Recap",
      "Football Package"
    ]) expect(isFullShowTitle(title), title).toBe(false);
  });
});

describe("helpers", () => {
  it("matches titles across punctuation and curly quotes", () => {
    expect(normalizeStoryTitle("Paly’s Black Scholars United Club")).toBe(normalizeStoryTitle("Palys Black Scholars United club!"));
  });

  it("takes the first real line of a description", () => {
    expect(descriptionLead("https://x.com\nFollow us on Instagram @infocusnews\nThe girls' team beat Gunn in a five-set thriller at home.")).toBe(
      "The girls' team beat Gunn in a five-set thriller at home."
    );
    expect(descriptionLead("")).toBe("");
  });
});

describe("loadYoutubeCandidates", () => {
  beforeEach(() => m.read.mockReset());

  const item = (videoId: string, title: string, extra: Record<string, unknown> = {}) => ({
    snippet: { title, description: "", publishedAt: "2026-01-02T00:00:00Z" },
    contentDetails: { videoId, videoPublishedAt: "2025-12-01T18:00:00Z" },
    status: { privacyStatus: "public" },
    ...extra
  });

  it("pages through uploads and skips shows, Shorts, private videos, packages and website duplicates", async () => {
    m.read
      .mockResolvedValueOnce({ items: [item("a", "Football Package"), item("b", "InFocus News | Friday, May 1st, 2026")], nextPageToken: "p2" })
      .mockResolvedValueOnce({
        items: [
          item("c", "Private video"),
          item("d", "Secret", { status: { privacyStatus: "unlisted" } }),
          item("e", "Already a package"),
          item("f", "Paly’s Dance Team"),
          item("g", "PALY Varsity Girls' Volleyball Vs Cupertino"),
          item("h", "Palo Alto High School I.C.E Walkout #infocusnews #protest #breakingnews"),
          item("i", "Iran's Regime Change | Protests and Power")
        ]
      });
    const { candidates, titleMatches } = await loadYoutubeCandidates({
      videoIds: new Set(["e"]),
      websiteTitles: new Set([normalizeStoryTitle("Paly's Dance Team"), ...storyTitleKeys("Iran’s Regime Change")])
    });
    expect(m.read.mock.calls[0][0]).toContain("playlistId=UUabc123");
    expect(m.read.mock.calls[1][0]).toContain("pageToken=p2");
    expect(candidates.map((candidate) => candidate.sourceKey)).toEqual(["youtube:a", "youtube:g"]);
    // The website post titled "Iran’s Regime Change" (no video) can borrow this one's.
    expect(titleMatches).toContainEqual({ key: normalizeStoryTitle("Iran’s Regime Change"), videoId: "i" });
    expect(candidates[0]).toMatchObject({ source: "youtube", url: "https://www.youtube.com/watch?v=a", storyDate: new Date("2025-12-01T18:00:00Z") });
  });
});
