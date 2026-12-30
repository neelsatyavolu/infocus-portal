import { ExternalLink as ExternalLinkIcon, FileText } from "lucide-react";
import { Disclosure } from "@/components/kit/disclosure";
import { StatusTag } from "@/components/kit/status-tag";
import { NEW_POST_TAG_CLASS } from "@/components/announcements/announcements-seen";
import { buttonVariants } from "@/components/ui/button";
import { dateKeyInTimeZone } from "@/src/lib/announcement-submission";
import type { SlackAnnouncementItem, SlackFileAttachment } from "@/src/lib/slack-announcements";
import { cn } from "@/src/lib/utils";

/** One day of the feed, with an anchor id built from the Pacific date (unique across years). */
export type FeedDay = {
  id: string;
  label: string;
  shortLabel: string;
  monthLabel: string;
  items: SlackAnnouncementItem[];
};

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

function dateFromKey(key: string) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day, 12));
}

function keyFor(item: SlackAnnouncementItem | undefined) {
  if (!item) return null;
  const posted = new Date(item.postedAt);
  if (Number.isNaN(posted.getTime())) return null;
  const key = dateKeyInTimeZone(posted);
  return DATE_KEY.test(key) ? key : null;
}

const NEW_TAB = <span className="sr-only"> (opens in a new tab)</span>;

/** Adds ids, the year on older days ("Wednesday, October 15, 2025") and the rail's labels. */
export function buildFeedDays(groups: Array<{ dateLabel: string; items: SlackAnnouncementItem[] }>, now = new Date()): FeedDay[] {
  const thisYear = dateKeyInTimeZone(now).slice(0, 4);
  const used = new Set<string>();
  return groups.map((group, index) => {
    const key = keyFor(group.items[0]);
    const date = key ? dateFromKey(key) : null;
    let id = key ? `day-${key}` : `day-${index}`;
    if (used.has(id)) id = `${id}-${index}`;
    used.add(id);
    const year = key?.slice(0, 4);
    return {
      id,
      label: year && year !== thisYear ? `${group.dateLabel}, ${year}` : group.dateLabel,
      shortLabel: date
        ? `${date.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" })} ${date.getUTCDate()}`
        : group.dateLabel,
      monthLabel: date ? date.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }) : "Earlier",
      items: group.items
    };
  });
}

function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "IF"
  );
}

function AuthorAvatar({ item }: { item: SlackAnnouncementItem }) {
  const size = "h-8 w-8 sm:h-control sm:w-control";
  return (
    // Same height as the name line and pinned to the top, so the avatar centres on the name, not the post.
    <div className="flex min-h-8 items-center self-start sm:min-h-9 pointer-coarse:min-h-11">
      {item.authorImageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={item.authorImageUrl}
          alt=""
          width={36}
          height={36}
          loading="lazy"
          decoding="async"
          className={cn(size, "shrink-0 rounded-full object-cover")}
        />
      ) : (
        <div className={cn(size, "grid shrink-0 place-items-center rounded-full av-gray text-xs font-semibold")}>
          {initials(item.authorName)}
        </div>
      )}
    </div>
  );
}

/** Largest box an inline image is drawn in; it keeps its shape inside it. */
const IMAGE_MAX_WIDTH = 400;
const IMAGE_MAX_HEIGHT = 320;

function fitImage({ width, height }: { width: number; height: number }) {
  const scale = Math.min(1, IMAGE_MAX_WIDTH / width, IMAGE_MAX_HEIGHT / height);
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

function AttachmentImage({ file, image }: { file: SlackFileAttachment; image: { width: number; height: number } }) {
  const size = fitImage(image);
  return (
    <a
      href={`/api/slack/files/${file.id}`}
      target="_blank"
      rel="noopener noreferrer"
      title={file.title}
      className="block w-fit max-w-full overflow-hidden rounded-lg bg-well focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/api/slack/files/${file.id}`}
        alt={file.title}
        width={size.width}
        height={size.height}
        loading="lazy"
        decoding="async"
        className="block h-auto max-w-full"
      />
      {NEW_TAB}
    </a>
  );
}

function AttachmentCard({ file }: { file: SlackFileAttachment }) {
  return (
    <a
      href={`/api/slack/files/${file.id}`}
      target="_blank"
      rel="noopener noreferrer"
      className="flex h-control w-full max-w-sm min-w-0 items-center gap-3 rounded-lg bg-well px-3 text-sm text-foreground transition-colors hover:bg-fill-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <FileText className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      <span className="min-w-0 flex-1 truncate font-medium">{file.title}</span>
      {file.prettyType ? <span className="shrink-0 text-[13px] text-muted-foreground">{file.prettyType}</span> : null}
      {NEW_TAB}
    </a>
  );
}

function AnnouncementBody({ item }: { item: SlackAnnouncementItem }) {
  const parts =
    item.parts.length > 0 ? item.parts : item.text ? [{ type: "text" as const, value: item.text }] : [];
  if (parts.length === 0 && item.attachments.length === 0) return null;
  return (
    <div className="mt-1 max-w-[72ch] space-y-3">
      {parts.length > 0 ? (
        <p className="whitespace-pre-wrap break-words text-[15px] leading-6 text-pretty text-foreground">
          {parts.map((part, index) =>
            part.type === "link" ? (
              <a
                key={`${part.href}-${index}`}
                href={part.href}
                target="_blank"
                rel="noopener noreferrer"
                className="break-all text-accent underline decoration-accent/40 underline-offset-2 hover:decoration-accent"
              >
                {part.label}
                {NEW_TAB}
              </a>
            ) : (
              <span key={index}>{part.value}</span>
            )
          )}
        </p>
      ) : null}
      {item.attachments.length > 0 ? (
        <ul className="space-y-2">
          {item.attachments.map((file) => (
            <li key={file.id}>
              {file.image ? <AttachmentImage file={file} image={file.image} /> : <AttachmentCard file={file} />}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/**
 * One post: avatar, then a name line (name, time, New, Open in Slack) over the body. Everything on
 * the name line sits together after the name, so nothing floats at the card's far edge on wide
 * screens.
 */
function SlackPost({ item }: { item: SlackAnnouncementItem }) {
  return (
    <article
      data-post-ts={item.ts}
      className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3 p-4 sm:grid-cols-[2.25rem_minmax(0,1fr)] md:p-5"
    >
      <AuthorAvatar item={item} />
      <div className="min-w-0">
        <div className="flex min-h-8 min-w-0 items-center gap-2 sm:min-h-9 pointer-coarse:min-h-11">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2">
            <span className="min-w-0 break-words text-[15px] font-semibold text-foreground">{item.authorName}</span>
            <time
              dateTime={item.postedAt}
              className="shrink-0 text-[13px] text-muted-foreground"
            >
              {item.timeLabel}
            </time>
            <span className={cn("hidden shrink-0", NEW_POST_TAG_CLASS)}>
              <StatusTag tone="success" size="sm">
                New
              </StatusTag>
            </span>
          </div>
          <a
            href={item.permalink}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open in Slack (opens in a new tab)"
            title="Open in Slack"
            className={cn(
              buttonVariants({ variant: "ghost", size: "icon-sm" }),
              "-ml-1 shrink-0 text-muted-foreground pointer-coarse:h-11 pointer-coarse:w-11"
            )}
          >
            <ExternalLinkIcon aria-hidden />
          </a>
        </div>
        <AnnouncementBody item={item} />
      </div>
    </article>
  );
}

/** The feed: a label row per day (day, post count) over one card of post rows. */
export function SlackFeed({ days }: { days: FeedDay[] }) {
  return (
    <div className="min-w-0 space-y-8 lg:col-start-1 lg:row-start-1">
      {days.map((day) => (
        <section
          key={day.id}
          id={day.id}
          aria-labelledby={`${day.id}-title`}
          // Off-screen days skip layout and paint until scrolled near (the feed can hold months).
          className="scroll-mt-[calc(var(--app-header-h,0px)+2rem)] space-y-3 [contain-intrinsic-size:auto_24rem] [content-visibility:auto]"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id={`${day.id}-title`} className="text-lg font-semibold tracking-[-0.01em]">{day.label}</h2>
            <span className="text-[13px] text-muted-foreground">
              {day.items.length} {day.items.length === 1 ? "post" : "posts"}
            </span>
          </div>
          <ol className="divide-y divide-border rounded-xl bg-card">
            {day.items.map((item) => (
              <li key={item.id}>
                <SlackPost item={item} />
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

/** Consecutive days of the same month, with the month's post total (the rail's folders). */
export function groupFeedDaysByMonth(days: FeedDay[]) {
  const months: Array<{ label: string; posts: number; days: FeedDay[] }> = [];
  for (const day of days) {
    const last = months[months.length - 1];
    if (last && last.label === day.monthLabel) {
      months[months.length - 1] = { ...last, posts: last.posts + day.items.length, days: [...last.days, day] };
    } else {
      months.push({ label: day.monthLabel, posts: day.items.length, days: [day] });
    }
  }
  return months;
}

/** "Tue 15" in December → "Tue, Dec 15"; a day with no readable date keeps its own label. */
function phoneDayLabel(day: FeedDay) {
  const [weekday, date] = day.shortLabel.split(" ");
  return day.monthLabel === "Earlier" || !date ? day.shortLabel : `${weekday}, ${day.monthLabel.slice(0, 3)} ${date}`;
}

/** A horizontal date strip on phones, a month index beside the feed on desktop. */
export function SlackDayIndex({ days }: { days: FeedDay[] }) {
  const months = groupFeedDaysByMonth(days);
  return (
    <nav aria-label="Jump to a day" className="flex min-w-0 flex-col overflow-hidden rounded-xl bg-card lg:max-h-[calc(100dvh-var(--app-header-h,0px)-4rem)]">
      <div className="hidden shrink-0 items-baseline justify-between gap-3 px-5 pb-1 pt-4 lg:flex">
        <h2 id="feed-days-title" className="text-[17px] font-semibold tracking-[-0.01em] text-foreground">
          Days
        </h2>
        <span className="text-[13px] text-muted-foreground">{days.length}</span>
      </div>
      <div className="flex gap-1 overflow-x-auto overscroll-x-contain p-1 lg:hidden">
        {days.map((day) => (
          <a key={day.id} href={`#${day.id}`} aria-label={day.label}
            className="flex min-h-11 shrink-0 items-center rounded-lg px-3.5 text-sm transition-colors hover:bg-well focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
            {phoneDayLabel(day)}
          </a>
        ))}
      </div>
      <div className="hidden min-h-0 flex-1 overflow-y-auto px-2 pb-2 lg:block">
        {months.map((month, index) => (
          <Disclosure key={`${month.label}-${index}`} summary={month.label} count={month.posts} defaultOpen={index === 0} className="[&_button]:px-2" bodyClassName="pt-0">
            <ul className="pb-1">
              {month.days.map((day) => (
                <li key={day.id}>
                  <a
                    href={`#${day.id}`}
                    className="flex h-10 items-center gap-2 rounded-lg pl-8 pr-3 text-sm text-subtle transition-colors hover:bg-well hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                  >
                    <span className="min-w-0 flex-1 truncate">{day.shortLabel}</span>
                    <span className="text-[13px] text-muted-foreground">{day.items.length}</span>
                  </a>
                </li>
              ))}
            </ul>
          </Disclosure>
        ))}
      </div>
    </nav>
  );
}
