import type { Metadata } from "next";
import { ArrowUpRight, Megaphone } from "lucide-react";
import { NewPostsMarker } from "@/components/announcements/new-posts-marker";
import { FEED_RAIL_GRID, FEED_RAIL_STICKY } from "@/components/announcements/sizes";
import { buildFeedDays, SlackDayIndex, SlackFeed } from "@/components/announcements/slack-feed";
import { Alert } from "@/components/kit/alert";
import { EmptyState } from "@/components/kit/empty-state";
import { PageHeader } from "@/components/page-header";
import { buttonVariants } from "@/components/ui/button";
import { requireUserId } from "@/src/lib/auth";
import { groupSlackAnnouncements } from "@/src/lib/slack-announcements";
import { getProgramConfig } from "@/src/server/program-settings";
import { loadSlackAnnouncements } from "@/src/server/slack-announcements";

export const metadata: Metadata = { title: "Announcements" };

export default async function AnnouncementsPage() {
  await requireUserId();
  const [{ configured, items, error }, { slackInviteUrl }] = await Promise.all([
    loadSlackAnnouncements(),
    getProgramConfig()
  ]);
  const days = buildFeedDays(groupSlackAnnouncements(items));
  const postCount = items.length;

  return (
    <div className="route-enter space-y-6">
      <PageHeader
        title="Announcements"
        description={
          postCount > 0 ? (
            <>
              {postCount} {postCount === 1 ? "post" : "posts"} across {days.length} {days.length === 1 ? "day" : "days"} from #announcements in Slack
            </>
          ) : (
            "Posts from #announcements in the class Slack."
          )
        }
        actions={
          slackInviteUrl ? (
            <a href={slackInviteUrl} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline" })}>
              Join Slack
              <ArrowUpRight aria-hidden />
            </a>
          ) : undefined
        }
      />

      {/* On a Slack error the server still returns the last posts it had; they show below the alert. */}
      {error ? <Alert tone="danger">{error}</Alert> : null}

      {days.length > 0 ? (
        <div className={FEED_RAIL_GRID}>
          <aside className={`lg:col-start-2 lg:row-start-1 ${FEED_RAIL_STICKY}`}>
            <SlackDayIndex days={days} />
          </aside>
          <SlackFeed days={days} />
          <NewPostsMarker newestTs={items[0]?.ts ?? null} />
        </div>
      ) : error ? null : (
        <div className="rounded-xl bg-card">
          <EmptyState
            size="page"
            icon={Megaphone}
            title={configured ? "No announcements yet." : "Slack announcements are not connected yet."}
            description={configured ? "Posts in #announcements show up here." : undefined}
          />
        </div>
      )}
    </div>
  );
}
