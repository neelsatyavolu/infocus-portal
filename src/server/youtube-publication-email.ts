import { z } from "zod";
import { prisma } from "@/src/lib/prisma";
import { sendPreparedEmail } from "@/src/lib/email";
import { EMAIL_BRAND, escapeHtml, renderBrandedEmail } from "@/src/lib/email-layout";
import { mainAppOrigin } from "@/src/lib/hosts";
import { sendNativePushToUserIds } from "@/src/lib/native-push";
import { youtubeEmbedCode, youtubeWatchUrl } from "@/src/lib/youtube-publication";
import type { StoryOutcome } from "@/src/server/wordpress-story";

const emailPayload = z.object({ from: z.string(), to: z.string().email(), subject: z.string(), text: z.string(), html: z.string() });
// Older payloads have no push body; they all asked managers to copy the embed code.
const pushBody = z.object({ pushBody: z.string().default("Ready for the website. Open it to copy the embed code.") });

const storyTime = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Los_Angeles", weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit"
});

/** Without a story outcome (WordPress posting off) managers get the embed code to post by hand. */
export function publicationEmailPayload(
  publication: { rowId: string; title: string; showDate: string; videoId: string }, recipient: string, story?: StoryOutcome
) {
  const from = process.env.RESEND_FROM_EMAIL;
  if (!from || !process.env.RESEND_API_KEY) throw new Error("Publication email is not configured.");
  const watch = youtubeWatchUrl(publication.videoId);
  if (story?.status === "POSTED") {
    const content = renderBrandedEmail({
      heading: "Package scheduled on infocusnews.tv",
      paragraphs: [publication.title, `Goes live: ${storyTime.format(story.publishAt)}`, `Watch: ${watch}`,
        "The Portal posted it with the YouTube thumbnail and picked its category. Check the story and change anything that's off."],
      ctaLabel: "Review the story", ctaUrl: story.editUrl
    });
    return { from, to: recipient, subject: `Scheduled: ${publication.title}`, html: content.html, text: content.text,
      pushBody: "Scheduled on infocusnews.tv. Open it to review the story." };
  }
  const embed = youtubeEmbedCode(publication.videoId);
  const page = `${mainAppOrigin()}/publishing-queue/${encodeURIComponent(publication.rowId)}`;
  const failed = story?.status === "FAILED"
    ? [`The Portal couldn't post it to infocusnews.tv (${story.error}), so please post it by hand.`] : [];
  const content = renderBrandedEmail({
    heading: "Package ready for the website",
    paragraphs: [publication.title, `Air date: ${publication.showDate}`, `Watch: ${watch}`, ...failed],
    ctaLabel: "View package & copy embed code", ctaUrl: page,
    extraHtml: `<p style="margin:0 0 8px;font-size:14px;color:${EMAIL_BRAND.muted}">Embed code</p><pre style="margin:0;padding:14px 16px;background:${EMAIL_BRAND.well};border-radius:8px;white-space:pre-wrap;overflow-wrap:anywhere;font-family:Menlo,Consolas,monospace;font-size:12px;line-height:1.5;color:${EMAIL_BRAND.ink}">${escapeHtml(embed)}</pre>`
  });
  return { from, to: recipient, subject: `Published: ${publication.title}`,
    html: content.html, text: `${content.text}\n\nEmbed code:\n${embed}`,
    pushBody: "Ready for the website. Open it to copy the embed code." };
}

export async function deliverPublicationEmails(publicationId: string, now = new Date()) {
  const emails = await prisma.youtubePublicationEmail.findMany({
    where: { publicationId, sentAt: null, cancelledAt: null },
    include: { publication: { select: { rowId: true } } }
  });
  let pending = 0;
  for (const email of emails) {
    const manager = await prisma.publishingManager.findUnique({
      where: { userId: email.recipientUserId }, select: { user: { select: { email: true } } }
    });
    if (manager?.user.email?.trim().toLowerCase() !== email.recipient) {
      await prisma.youtubePublicationEmail.update({ where: { id: email.id },
        data: { cancelledAt: now, lastError: "Recipient is no longer a manager at this email address." } });
      continue;
    }
    // Resend deduplicates for 24h. Leave a safety margin and never guess after expiry.
    if (email.firstAttemptAt && now.getTime() - email.firstAttemptAt.getTime() >= 23 * 60 * 60 * 1000) {
      await prisma.youtubePublicationEmail.update({ where: { id: email.id },
        data: { lastError: "Check Resend delivery history before retrying this email; its deduplication window expired." } });
      pending++;
      continue;
    }
    try {
      if (!email.firstAttemptAt) {
        await prisma.youtubePublicationEmail.update({ where: { id: email.id }, data: { firstAttemptAt: now } });
      }
      await sendPreparedEmail(emailPayload.parse(email.payload), `youtube-publication/${email.id}`);
      await prisma.youtubePublicationEmail.update({ where: { id: email.id }, data: { sentAt: now, lastError: null } });
    } catch {
      await prisma.youtubePublicationEmail.update({ where: { id: email.id }, data: { lastError: "Manager email delivery failed; retry pending." } });
      pending++;
      continue;
    }
    // Only after a successful send, so retries never push twice. Never throws.
    const rowId = email.publication?.rowId;
    await sendNativePushToUserIds([email.recipientUserId], {
      title: emailPayload.parse(email.payload).subject,
      body: pushBody.parse(email.payload).pushBody,
      url: `${mainAppOrigin()}/publishing-queue${rowId ? `/${encodeURIComponent(rowId)}` : ""}`
    });
  }
  await prisma.youtubePublication.update({ where: { id: publicationId },
    data: { lastError: pending ? "Some manager emails are pending. Check publication email delivery records." : null } });
  return { pending };
}
