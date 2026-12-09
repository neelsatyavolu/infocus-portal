import type { Prisma } from "@prisma/client";
import { inngest } from "@/src/lib/inngest";
import { prisma } from "@/src/lib/prisma";
import { finalCutHeadline } from "@/src/lib/package-headline";
import { resolveOriginalDownloadUrl } from "@/src/lib/media-playback";
import { isPublicationDue, publicationDateKey } from "@/src/lib/youtube-publication";
import { samePerson } from "@/src/lib/wordpress-story";
import { beginYoutubeUpload, checkYoutubeVideo, PublicationError, readUploadProgress, setYoutubeThumbnail, sourceVideoSize,
  uploadYoutubeChunk, verifyYoutubeChannel, youtubeAccessToken, youtubePublishingConfig } from "@/src/server/youtube-client";
import { readPoster } from "@/src/server/show-publishing-worker";
import { advanceWordpressStory, type StoryOutcome } from "@/src/server/wordpress-story";
import { wordpressConfig } from "@/src/server/wordpress-client";
import { deliverPublicationEmails, publicationEmailPayload } from "@/src/server/youtube-publication-email";

export async function dueYoutubePackageIds(now = new Date(), afterId?: string) {
  const config = youtubePublishingConfig();
  if (!config) return [];
  const rows = await prisma.packageProgressRow.findMany({
    where: { OR: [
      { queuedForAirAt: { not: null }, queuedForShowDate: { gte: config.startDate, lte: publicationDateKey(now) }, youtubePublication: null },
      // Started uploads keep going whatever the air date, so a manual publish finishes before show day.
      { queuedForAirAt: { not: null }, youtubePublication: { status: { in: ["UPLOADING", "PROCESSING"] } } },
      { youtubePublication: { status: "PUBLISHED", emails: { some: { sentAt: null, cancelledAt: null } } } },
      { youtubePublication: { status: "PUBLISHED", wordpressStatus: "PENDING" } }
    ] },
    select: { id: true }, orderBy: { id: "asc" }, take: 100,
    ...(afterId ? { cursor: { id: afterId }, skip: 1 } : {})
  });
  return rows.map((row) => row.id);
}

const publicationInclude = {
  youtubePublication: true, finalCutMediaItem: { include: { currentVersion: true } },
  members: { select: { user: { select: { name: true } } }, orderBy: { createdAt: "asc" } }
} satisfies Prisma.PackageProgressRowInclude;

type PublicationRow = Prisma.PackageProgressRowGetPayload<{ include: typeof publicationInclude }>;

/** True when the Final Cut changed after a producer queued the package; it must be queued again to publish. */
function finalCutChangedSinceQueued(row: PublicationRow) {
  const source = row.finalCutMediaItem?.currentVersion;
  return Boolean(row.queuedMediaVersionId && source && source.id !== row.queuedMediaVersionId);
}

/** Pins the current Final Cut version for upload; null when it is not a ready video or not the queued version. */
async function createPublication(row: PublicationRow, showDate: string, channelId: string) {
  const source = row.finalCutMediaItem?.currentVersion;
  if (!source || source.status !== "READY" || source.sourceType !== "VIDEO" || row.finalCutMediaItem?.deletedAt) return null;
  if (finalCutChangedSinceQueued(row)) return null;
  return prisma.youtubePublication.upsert({ where: { rowId: row.id }, update: {}, create: {
    rowId: row.id, title: finalCutHeadline(row.finalCutMediaItem) || row.groupTopic || "Untitled package", showDate,
    mediaVersionId: source.id, channelId
  } });
}

/** Producer's Publish to YouTube: starts the upload now instead of on the air date. Returns an error message, or null. */
export async function startYoutubePublication(rowId: string): Promise<string | null> {
  const config = youtubePublishingConfig();
  if (!config) return "YouTube publishing is not configured.";
  const row = await prisma.packageProgressRow.findUnique({ where: { id: rowId }, include: publicationInclude });
  if (!row) throw new Error("NOT_FOUND");
  if (!row.queuedForAirAt || !row.queuedForShowDate) return "Put this package on a show first.";
  if (row.youtubePublication) return "This package is already on its way to YouTube.";
  if (finalCutChangedSinceQueued(row)) return "The final cut changed after this package was queued. Send it to the queue again to publish the new cut.";
  if (!await createPublication(row, row.queuedForShowDate, config.channelId)) return "The final cut is not ready to publish.";
  // The discover cron also picks up started uploads, so a failed send only delays the start.
  await inngest.send({ name: "youtube/publication.advance", data: { rowId } })
    .catch((error) => console.error("youtube manual publish: event send failed", { rowId, error }));
  return null;
}

/** One bounded chunk/processing check. Called only by the per-row serialized Inngest worker. */
export async function advanceYoutubePublication(rowId: string, now = new Date()): Promise<{ more: boolean }> {
  const config = youtubePublishingConfig();
  if (!config) return { more: false };
  const row = await prisma.packageProgressRow.findUnique({ where: { id: rowId }, include: publicationInclude });
  if (!row) return { more: false };
  let publication = row.youtubePublication;
  if (publication?.status === "PUBLISHED") {
    if (publication.wordpressStatus === "PENDING" && publication.videoId) {
      await advanceStory(row, { ...publication, videoId: publication.videoId }, now);
    }
    await deliverPublicationEmails(publication.id, now);
    return { more: false };
  }
  if (!row.queuedForAirAt || !row.queuedForShowDate || publication?.status === "FAILED") return { more: false };
  // Only the start waits for the air date; a started (or manually published) upload continues.
  if (!publication && !isPublicationDue(row.queuedForShowDate, config.startDate, config.hour, now)) return { more: false };
  if (publication && publication.showDate !== row.queuedForShowDate) {
    await prisma.youtubePublication.update({ where: { id: publication.id },
      data: { lastError: "Air date changed during upload. Reconcile the existing upload before resuming.", status: "FAILED" } });
    return { more: false };
  }
  if (!publication) {
    publication = await createPublication(row, row.queuedForShowDate, config.channelId);
    if (!publication) return { more: false };
  }
  try {
    if (publication.channelId !== config.channelId) throw new PublicationError("Publishing channel changed during upload.", true);
    const token = await youtubeAccessToken();
    if (publication.videoId) {
      if (!await checkYoutubeVideo(publication.videoId, token, publication.channelId)) return { more: false };
      const ready = { ...publication, videoId: publication.videoId };
      if (!publication.thumbnailSetAt) await setChosenThumbnail(row, ready, token, now);
      if (wordpressConfig()) {
        // Managers hear about it once the infocusnews.tv story is scheduled (or could not be).
        await prisma.youtubePublication.update({ where: { id: publication.id }, data: {
          status: "PUBLISHED", publishedAt: now, lastError: null, wordpressStatus: "PENDING"
        } });
        await advanceStory(row, ready, now);
      } else {
        // Publishing status and outbox are committed together, so a crash cannot lose notifications.
        await prisma.youtubePublication.update({ where: { id: publication.id }, data: {
          status: "PUBLISHED", publishedAt: now, lastError: null, emails: await managerOutbox(ready)
        } });
      }
      await deliverPublicationEmails(publication.id, now);
      return { more: false };
    }
    if (publication.uploadSessionUrl && publication.sourceSize) {
      const size = Number(publication.sourceSize);
      const progress = await readUploadProgress(publication.uploadSessionUrl, token, size);
      if (progress.videoId) {
        await prisma.youtubePublication.update({ where: { id: publication.id }, data: { videoId: progress.videoId, status: "PROCESSING", lastError: null } });
        return { more: true };
      }
      if (progress.offset === size) return { more: false };
      const version = await prisma.mediaVersion.findUnique({ where: { id: publication.mediaVersionId } });
      if (!version) throw new PublicationError("The original Final Cut version is no longer available.", true);
      const sourceUrl = await resolveOriginalDownloadUrl(version);
      if (!sourceUrl) throw new PublicationError("Final Cut download is unavailable.");
      const result = await uploadYoutubeChunk({ sourceUrl, sessionUrl: publication.uploadSessionUrl, token, size, offset: progress.offset });
      await prisma.youtubePublication.update({ where: { id: publication.id }, data: {
        lastError: null, ...(result.videoId ? { videoId: result.videoId, status: "PROCESSING" } : {})
      } });
      return { more: true };
    }
    await verifyYoutubeChannel(token, publication.channelId);
    const version = await prisma.mediaVersion.findUnique({ where: { id: publication.mediaVersionId } });
    if (!version) throw new PublicationError("The original Final Cut version is no longer available.", true);
    const sourceUrl = await resolveOriginalDownloadUrl(version);
    if (!sourceUrl) throw new PublicationError("Final Cut download is unavailable.");
    const size = await sourceVideoSize(sourceUrl);
    const sessionUrl = await beginYoutubeUpload(token, size, publication.title, publication.showDate, row.finalCutToss);
    // Save the session before sending any bytes. A lost init response cannot create a duplicate completed video.
    await prisma.youtubePublication.update({ where: { id: publication.id }, data: { sourceSize: BigInt(size), uploadSessionUrl: sessionUrl, lastError: null } });
    return { more: true };
  } catch (error) {
    const known = error instanceof PublicationError;
    await prisma.youtubePublication.update({ where: { id: publication.id }, data: {
      lastError: known ? error.message : "Publication interrupted; retry pending. Check publishing configuration if this persists.",
      ...(known && error.permanent ? { status: "FAILED" } : {})
    } });
    return { more: false };
  }
}

type ReadyPublication = NonNullable<PublicationRow["youtubePublication"]> & { videoId: string };

/** The frame the group picked for the published Final Cut version (its poster.jpg), or null when they picked none. */
async function chosenThumbnail(row: PublicationRow, mediaVersionId: string) {
  if (row.finalCutThumbnailVersionId !== mediaVersionId) return null;
  const version = await prisma.mediaVersion.findUnique({ where: { id: mediaVersionId }, select: { nasPath: true } });
  return version?.nasPath ? readPoster(version.nasPath) : null;
}

/**
 * Sets the group's chosen frame as the YouTube thumbnail, once. A failure is logged and not retried: the video
 * still publishes with YouTube's own frame rather than waiting on a thumbnail.
 */
async function setChosenThumbnail(row: PublicationRow, publication: ReadyPublication, token: string, now: Date) {
  try {
    const image = await chosenThumbnail(row, publication.mediaVersionId);
    if (image) await setYoutubeThumbnail(token, publication.videoId, image);
  } catch (error) {
    console.error("youtube publication: setting the chosen thumbnail failed", { rowId: row.id, error });
  }
  await prisma.youtubePublication.update({ where: { id: publication.id }, data: { thumbnailSetAt: now } });
}

async function managerOutbox(publication: ReadyPublication, story?: StoryOutcome) {
  const managers = await prisma.publishingManager.findMany({ select: { userId: true, user: { select: { email: true } } } });
  const recipients = new Map(managers.flatMap(({ userId, user }) => user.email
    ? [[user.email.trim().toLowerCase(), userId] as const] : []));
  return { createMany: { skipDuplicates: true, data: [...recipients].map(([recipient, recipientUserId]) => ({
    recipient, recipientUserId, payload: publicationEmailPayload(publication, recipient, story)
  })) } };
}

/**
 * The package's own toss, else the toss saved for its show in the Publishing Queue. A package uploaded straight to
 * the queue has no toss of its own, and the show's toss is where its reporters are named.
 */
async function storyToss(row: PublicationRow) {
  if (row.finalCutToss.trim() || !row.queuedForShowDate) return row.finalCutToss;
  const show = await prisma.showToss.findUnique({ where: { date: row.queuedForShowDate }, select: { toss: true } });
  return show?.toss ?? row.finalCutToss;
}

/** One infocusnews.tv attempt; a settled story and the manager outbox are committed together. */
async function advanceStory(row: PublicationRow, publication: ReadyPublication, now: Date) {
  const members = row.members.flatMap(({ user }) => user.name?.trim() ? [user.name.trim()] : []);
  // Co-reporters producers added in the Publishing Queue, after the roster and without repeating anyone on it.
  const extra = row.extraWriters.filter((name) => !members.some((member) => samePerson(member, name)));
  // The featured image is uploaded once; only that pass needs the chosen frame.
  const thumbnail = publication.wordpressMediaId === null
    ? await chosenThumbnail(row, publication.mediaVersionId).catch((error: unknown) => {
        console.error("infocusnews.tv story: reading the chosen thumbnail failed", { rowId: row.id, error });
        return null;
      })
    : null;
  const story = await advanceWordpressStory(publication,
    { topic: row.groupTopic, toss: await storyToss(row), writers: [...members, ...extra], thumbnail }, now);
  if (!story) return;
  await prisma.youtubePublication.update({ where: { id: publication.id }, data: story.status === "POSTED"
    ? { wordpressStatus: "POSTED", wordpressPostId: story.postId, wordpressUrl: story.url, wordpressError: null, emails: await managerOutbox(publication, story) }
    : { wordpressStatus: "FAILED", wordpressError: story.error, emails: await managerOutbox(publication, story) } });
}
