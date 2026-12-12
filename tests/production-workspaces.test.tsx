import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SlackDayIndex, buildFeedDays } from "@/components/announcements/slack-feed";
import { PastShows } from "@/app/(app)/publishing-queue/past-shows";
import { ReviewHeader } from "@/components/review/review-header";
import { SectionBar } from "@/components/project-assets/section-bar";

describe("Production workspaces", () => {
  it("keeps the archive fully visible to viewers without offering producer actions", () => {
    const row = {
      id: "story", cycleNumber: 3, groupTopic: "Arts", queuedForAirAt: null,
      queuedForShowDate: "2026-11-04", members: ["Abby"]
    };
    const html = renderToStaticMarkup(
      <PastShows canEdit={false} focusRowId={null}
        past={[{ date: "2026-11-04", label: "Wednesday, November 4", rows: [row] }]}
        renderRow={(story) => <a key={story.id} href={`/publishing-queue/${story.id}`}>{story.groupTopic}</a>}
      />
    );
    expect(html).toContain("Wednesday, November 4");
    expect(html).toContain('href="/publishing-queue/story"');
    expect(html).not.toContain("remove these packages");
    expect(html).not.toContain('role="dialog"');
  });

  it("offers the same day anchors in both phone and desktop layouts", () => {
    const days = buildFeedDays([{ dateLabel: "Friday, December 11", items: [{
      id: "post", ts: "1797000000.000001", authorName: "Sage", authorImageUrl: null, text: "Welcome",
      postedAt: "2026-12-11T17:00:00Z", timeLabel: "9 AM", dateLabel: "", parts: [], attachments: [],
      permalink: "https://example.edu/post"
    }] }]);
    const html = renderToStaticMarkup(<SlackDayIndex days={days} />);
    expect(html.match(/href="#day-2026-12-11"/g)).toHaveLength(2);
  });

  it("retains long titles and the folder toggle's controls relationship", () => {
    const header = renderToStaticMarkup(<ReviewHeader title="Community interview" eyebrow="Campus reporting" />);
    expect(header).toContain("Community interview");
    expect(header).not.toContain("line-clamp");
    const bar = renderToStaticMarkup(<SectionBar id="folders" label="Folders" count={3} open onToggle={() => {}} />);
    expect(bar).toContain('aria-controls="folders"');
    expect(bar).toContain('aria-expanded="true"');
  });
});
