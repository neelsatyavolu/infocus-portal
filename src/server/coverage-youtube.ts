import { coverageTagText, storyTitleKeys } from "@/src/lib/coverage";
import { uploadsPlaylistId } from "@/src/lib/public-feed";
import type { CoverageCandidate } from "@/src/server/coverage";
import { channelId, youtubeRead } from "@/src/server/public-feed";

/**
 * The Coverage Map's third source: every public video and past livestream on the InFocus YouTube
 * channel. About two thirds of the archive (2016 on, game livestreams, standalone packages) was
 * never posted to infocusnews.tv. Full-show episodes and bulletins are left out: their titles say
 * nothing about what they covered.
 */

// The uploads playlist holds about 1,300 videos; 50 a page.
const MAX_PAGES = 40;

// "InFocus News | Friday, November 20th, 2026", "infocus 8-18-17", "INFocus News Live Stream",
// "Monday, January 27th, 2020 - InFocus News", "Live Stream - Infocus News - The Eyes and Ears…".
const WEEKDAY = "(monday|tuesday|wednesday|thursday|friday)";
const FULL_SHOW = [
  /^in\s?focus\s?news\s*[|:–-]/i,
  // "InFocus News I Tuesday…", "InFocus Show | Thursday…", "InFocus News Season 23 Episode 22 Friday…"
  new RegExp(`^in\\s?focus\\b[^a-z]*(news|show)?\\b.*\\b${WEEKDAY}\\b`, "i"),
  // "infocus 8-18-17", "infocus 5 10 19", "infocus1-11", "infocus 77"
  /^[\d\s./-]*infocuss?[\s\d./q:-]*(am|pm)?$/i,
  // A bare date: "Friday, January 24th, 2020"
  new RegExp(`^${WEEKDAY},?\\s+[a-z]+\\s+\\d{1,2}(st|nd|rd|th)?,?\\s+\\d{4}$`, "i"),
  /^infocus news live ?stream$/i,
  /^live ?stream\s*[-–]\s*infocus/i,
  new RegExp(`^${WEEKDAY}\\b.*[-–|]\\s*infocus news\\s*$`, "i"),
  /\bbulletin\b/i
];
const UNAVAILABLE = new Set(["private video", "deleted video"]);

export function isFullShowTitle(title: string) {
  return FULL_SHOW.some((pattern) => pattern.test(title.trim()));
}

export { normalizeStoryTitle } from "@/src/lib/coverage";

/** The first real line of a description: no links, no boilerplate, short. */
export function descriptionLead(description: string) {
  const line = description
    .split("\n")
    .map((text) => text.replace(/https?:\/\/\S+/g, "").trim())
    .find((text) => text.length > 20 && !/subscribe|follow us|instagram|tiktok|@infocusnews/i.test(text));
  return line ? line.slice(0, 200) : "";
}

type PlaylistItem = {
  snippet?: { title?: string; description?: string; publishedAt?: string; resourceId?: { videoId?: string } };
  contentDetails?: { videoId?: string; videoPublishedAt?: string };
  status?: { privacyStatus?: string };
};

/**
 * Every story-like public video, minus ones already on the map as a package (`videoIds`) or as a
 * website post with the same title (`websiteTitles`, normalized).
 */
export async function loadYoutubeCandidates(skip: { videoIds: Set<string>; websiteTitles: Set<string> }) {
  const uploads = uploadsPlaylistId(channelId());
  if (!uploads) return { candidates: [] as CoverageCandidate[], titleMatches: [] as { key: string; videoId: string }[] };
  const read = await youtubeRead();
  const items: PlaylistItem[] = [];
  let pageToken = "";
  for (let page = 0; page < MAX_PAGES; page++) {
    const data = await read(
      `playlistItems?part=snippet,contentDetails,status&maxResults=50&playlistId=${encodeURIComponent(uploads)}` +
        (pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : "")
    );
    if (Array.isArray(data.items)) items.push(...(data.items as PlaylistItem[]));
    if (typeof data.nextPageToken !== "string") break;
    pageToken = data.nextPageToken;
  }
  // Videos skipped because a post or package has the same title: that story can borrow the video.
  const titleMatches: { key: string; videoId: string }[] = [];
  const candidates = items.flatMap((item): CoverageCandidate[] => {
    const videoId = item.contentDetails?.videoId ?? item.snippet?.resourceId?.videoId;
    const title = (item.snippet?.title ?? "").replace(/\s+/g, " ").trim();
    const published = item.contentDetails?.videoPublishedAt ?? item.snippet?.publishedAt;
    const storyDate = published ? new Date(published) : null;
    if (!videoId || !title || !storyDate || Number.isNaN(storyDate.getTime())) return [];
    if (item.status?.privacyStatus && item.status.privacyStatus !== "public") return [];
    if (UNAVAILABLE.has(title.toLowerCase()) || isFullShowTitle(title)) return [];
    // Shorts ("… #protest #breakingnews") are re-cuts of a package, not stories of their own.
    if (/(^|\s)#[a-z]/i.test(title)) return [];
    if (skip.videoIds.has(videoId)) return [];
    const matched = storyTitleKeys(title).filter((key) => skip.websiteTitles.has(key));
    if (matched.length) {
      titleMatches.push(...matched.map((key) => ({ key, videoId })));
      return [];
    }
    return [{
      sourceKey: `youtube:${videoId}`,
      source: "youtube",
      title,
      text: coverageTagText([title, descriptionLead(item.snippet?.description ?? "")]),
      url: `https://www.youtube.com/watch?v=${videoId}`,
      storyDate,
      inProgress: false,
      videoId,
      opinion: false
    }];
  });
  return { candidates, titleMatches };
}
