import { purgeExpiredSemesterGrades } from "@/src/server/semester-grades";
import { refreshAssociateFeedbackDaily } from "@/src/server/associate-feedback-schedule";
import { MediaStatus } from "@prisma/client";
import { deleteBunnyVideo } from "@/src/lib/bunny";
import { isNasVideoId, nasDelete } from "@/src/lib/nas-storage";
import { inngest } from "@/src/lib/inngest";
import {
  AI_DETECTION_EVENT,
  planAiDetection,
  pollAiDetection,
  recordAiDetectionFailure,
  submitAiDetection
} from "@/src/server/applications/ai-detection";
import { prisma } from "@/src/lib/prisma";
import { recomputeForProjectName } from "@/src/server/cycle-cut-status";
import { runEquipmentOverdueJob } from "@/src/server/equipment-overdue";
import { syncSchoolCalendarDaily } from "@/src/server/school-calendar-schedule";
import { generateIdeasDaily } from "@/src/server/ideas-schedule";
import { syncCoverageDaily } from "@/src/server/coverage-schedule";
import { coverageLeanCheck } from "@/src/server/coverage-lean-schedule";
import { runConfiguredHubBackup } from "@/src/server/hub-backup-run";
import { getPendingMasterCalendarSyncMonths, syncMasterCalendarMonth } from "@/src/server/master-calendar-sync";
import { notifyManagersOfReadyVersion } from "@/src/server/notify-media-ready";
import { discoverYoutubePublications, publishYoutubePackage } from "@/src/server/youtube-publishing-jobs";
import { loadReviewRemindersPaused, runPackageReviewReminders } from "@/src/server/package-review-reminders";
import { runShowRolesConfirmReminders } from "@/src/server/show-roles-confirm";
import { runShowEditReminders } from "@/src/server/show-editor-notify";
import { runAnchorReminders, runPaAnnouncerReminders } from "@/src/server/anchor-reminders";
import { runStageDeadlineReminders } from "@/src/server/stage-deadline-reminders";
import {
  runARollReviewReminders,
  runParticipationDockReminders
} from "@/src/server/stage-review-reminders";
import { selectLivestreamHoursReminders, sendLivestreamHoursReminders } from "@/src/server/livestream-hours-reminders";
import { birthdayCardNames } from "@/src/lib/birthday-slack";
import { findTodaysBirthdays, postBirthdayGif } from "@/src/server/birthday-slack";
import { renderBirthdayGif } from "@/src/server/birthday-slack-gif";
import { runClassBoardSlackPost } from "@/src/server/class-board-slack";
import { runChristmasSlackPost } from "@/src/server/christmas-slack";
import { sendWrappedLaunchNotifications } from "@/src/server/wrapped-notify";
import { runHarvestSlackPost } from "@/src/server/thanksgiving-slack";
import { christmasSlackPostTimes } from "@/src/lib/christmas-slack";
import { pacificDateKey } from "@/src/lib/meetings/schedule";
import { harvestSlackPostTimes, slackPostTimesOn } from "@/src/lib/thanksgiving-slack";
import { getHolidayContests } from "@/src/server/holiday-contests";
import { MEETING_CALENDAR_EVENT, runMeetingCalendarJob } from "@/src/server/meetings-google-calendar";
import { reticketScribes } from "@/src/server/meetings-housekeeping";
import { retryScribeRekey, SCRIBE_REKEY_RETRY_EVENT, SCRIBE_RETRY_DELAYS_MS } from "@/src/server/meetings-scribe";
import { runNewsAlerts } from "@/src/server/news-alerts";
import { refreshTomorrowBulletins } from "@/src/server/teleprompter-bulletin-refresh";
import { ensureUpcomingProducerMeetings } from "@/src/server/meetings-schedule";

type BunnyWebhookEvent = {
  videoGuid?: string;
  guid?: string;
  status?: string;
  state?: string;
  encodeProgress?: number;
  duration?: number;
  width?: number;
  height?: number;
};

function mapWebhookToStatus(payload: BunnyWebhookEvent): MediaStatus {
  const status = `${payload.status ?? payload.state ?? ""}`.toLowerCase();

  if (status.includes("fail") || status.includes("error")) {
    return MediaStatus.FAILED;
  }

  if (status.includes("ready") || status.includes("complete") || status.includes("finished")) {
    return MediaStatus.READY;
  }

  return MediaStatus.PROCESSING;
}

export const bunnyWebhookProcessed = inngest.createFunction(
  {
    id: "bunny-webhook-processed"
  },
  { event: "bunny/webhook.received" },
  async ({ event, step }) => {
    const payload = event.data as BunnyWebhookEvent;
    const videoGuid = payload.videoGuid ?? payload.guid;

    if (!videoGuid) {
      return { skipped: true };
    }

    const version = await prisma.mediaVersion.findUnique({
      where: { bunnyVideoId: videoGuid },
      include: { mediaItem: { include: { project: true, folder: true } } }
    });

    if (!version) {
      return { skipped: true };
    }

    const previousStatus = version.status;
    const status = mapWebhookToStatus(payload);

    const data = {
      status,
      durationSeconds:
        typeof payload.duration === "number" && payload.duration >= 0 ? payload.duration : undefined,
      width: typeof payload.width === "number" ? payload.width : undefined,
      height: typeof payload.height === "number" ? payload.height : undefined
    };

    let claimedReady = false;
    if (status === MediaStatus.READY && previousStatus !== MediaStatus.READY) {
      const result = await prisma.mediaVersion.updateMany({
        where: { id: version.id, status: { not: MediaStatus.READY } },
        data
      });
      claimedReady = result.count > 0;
    } else {
      await prisma.mediaVersion.update({ where: { id: version.id }, data });
    }

    await prisma.activityEvent.create({
      data: {
        workspaceId: version.mediaItem.project.workspaceId,
        projectId: version.mediaItem.project.id,
        mediaItemId: version.mediaItemId,
        mediaVersionId: version.id,
        type: "media.version.status.updated",
        payload: { status }
      }
    });

    await prisma.auditLog.create({
      data: {
        workspaceId: version.mediaItem.project.workspaceId,
        projectId: version.mediaItem.project.id,
        mediaItemId: version.mediaItemId,
        mediaVersionId: version.id,
        action: "media.version.status.update",
        targetType: "MediaVersion",
        targetId: version.id,
        metadata: { status }
      }
    });

    if (claimedReady) {
      // Notifications wrapped in step.run so they retry independently if delivery fails
      // (we've already atomically claimed the version, so retry-from-start would skip them).
      await step.run("notify-managers-on-ready", async () => {
        await notifyManagersOfReadyVersion(version.id);
        await recomputeForProjectName(version.mediaItem.project.name);
      });
    }

    return { updated: true, status };
  }
);

export const purgeExpiredTrash = inngest.createFunction(
  {
    id: "purge-expired-trash"
  },
  {
    cron: "0 4 * * *"
  },
  async () => {
    // A reset semester's saved grades go 14 days after the reset (src/server/semester-grades.ts).
    await purgeExpiredSemesterGrades().catch((error: unknown) => console.error("purge-expired-trash: semester grades", error));
    const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const staleMedia = await prisma.mediaItem.findMany({
      where: { deletedAt: { not: null, lte: cutoff } },
      include: {
        project: { select: { id: true, workspaceId: true } },
        versions: { select: { bunnyVideoId: true, nasPath: true, storageProvider: true } }
      },
      take: 200
    });

    if (staleMedia.length === 0) {
      return { purged: 0 };
    }

    let purged = 0;
    for (const media of staleMedia) {
      try {
        for (const version of media.versions) {
          if (version.storageProvider === "NAS" || isNasVideoId(version.bunnyVideoId)) {
            if (version.nasPath) await nasDelete(version.nasPath);
          } else {
            await deleteBunnyVideo(version.bunnyVideoId);
          }
        }

        await prisma.mediaItem.delete({ where: { id: media.id } });

        await prisma.activityEvent.create({
          data: {
            workspaceId: media.project.workspaceId,
            projectId: media.project.id,
            type: "media.permanently_deleted",
            payload: { mediaId: media.id, source: "retention", title: media.title }
          }
        });

        await prisma.auditLog.create({
          data: {
            workspaceId: media.project.workspaceId,
            projectId: media.project.id,
            action: "media.permanent_delete.retention",
            targetType: "MediaItem",
            targetId: media.id,
            metadata: { title: media.title, deletedAt: media.deletedAt }
          }
        });

        purged += 1;
      } catch (error) {
        console.error(`purge-expired-trash: failed to purge media ${media.id}`, error);
      }
    }

    return { purged };
  }
);

export const purgeStaleVideoVersions = inngest.createFunction(
  {
    id: "purge-stale-video-versions"
  },
  {
    cron: "15 4 * * *"
  },
  async () => {
    const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const staleMedia = await prisma.mediaItem.findMany({
      where: {
        deletedAt: null,
        currentVersionId: { not: null },
        currentVersion: { sourceType: "VIDEO", createdAt: { lte: cutoff } },
        versions: { some: { sourceType: "VIDEO" } },
        // A package's Initial Cut keeps every version (members download them later); the semester reset clears it.
        initialCutForRows: { none: {} }
      },
      select: {
        id: true,
        title: true,
        currentVersionId: true,
        project: { select: { id: true, workspaceId: true } },
        versions: {
          where: { sourceType: "VIDEO" },
          orderBy: { versionNumber: "desc" },
          select: {
            id: true,
            bunnyVideoId: true,
            versionNumber: true,
            nasPath: true,
            storageProvider: true
          }
        }
      },
      take: 200
    });

    if (staleMedia.length === 0) {
      return { prunedMedia: 0, prunedVersions: 0 };
    }

    let prunedMedia = 0;
    let prunedVersions = 0;

    for (const media of staleMedia) {
      const versionsToDelete = media.versions.filter((version) => version.id !== media.currentVersionId);
      if (versionsToDelete.length === 0) continue;

      try {
        for (const version of versionsToDelete) {
          if (version.storageProvider === "NAS" || isNasVideoId(version.bunnyVideoId)) {
            if (version.nasPath) await nasDelete(version.nasPath);
          } else {
            await deleteBunnyVideo(version.bunnyVideoId);
          }
        }

        const deleted = await prisma.mediaVersion.deleteMany({
          where: {
            id: { in: versionsToDelete.map((version) => version.id) },
            mediaItemId: media.id,
            sourceType: "VIDEO"
          }
        });

        await prisma.activityEvent.create({
          data: {
            workspaceId: media.project.workspaceId,
            projectId: media.project.id,
            mediaItemId: media.id,
            mediaVersionId: media.currentVersionId,
            type: "media.version.retention.purged",
            payload: {
              keptVersionId: media.currentVersionId,
              removedVersionCount: deleted.count,
              removedVersionNumbers: versionsToDelete.map((version) => version.versionNumber)
            }
          }
        });

        await prisma.auditLog.create({
          data: {
            workspaceId: media.project.workspaceId,
            projectId: media.project.id,
            mediaItemId: media.id,
            mediaVersionId: media.currentVersionId,
            action: "media.version.retention.purge",
            targetType: "MediaItem",
            targetId: media.id,
            metadata: {
              keptVersionId: media.currentVersionId,
              removedVersionIds: versionsToDelete.map((version) => version.id),
              removedVersionNumbers: versionsToDelete.map((version) => version.versionNumber),
              title: media.title
            }
          }
        });

        if (deleted.count > 0) {
          prunedMedia += 1;
          prunedVersions += deleted.count;
        }
      } catch (error) {
        console.error(`purge-stale-video-versions: failed to prune media ${media.id}`, error);
      }
    }

    return { prunedMedia, prunedVersions };
  }
);

export const autoSyncMasterCalendar = inngest.createFunction(
  {
    // Renamed from "master-calendar-auto-sync" to force fresh registration in Inngest —
    // the prior ID had a stuck every-minute schedule somewhere in the registry.
    id: "master-calendar-auto-sync-daily"
  },
  {
    cron: "0 9 * * *"
  },
  async () => {
    const pendingMonths = (await getPendingMasterCalendarSyncMonths()).slice(0, 3);

    if (pendingMonths.length === 0) {
      return { synced: 0, pending: 0 };
    }

    const results: Array<{ monthKey: string; synced: boolean; entryCount?: number; error?: string }> = [];
    for (const monthKey of pendingMonths) {
      try {
        const synced = await syncMasterCalendarMonth(monthKey);
        results.push({ monthKey, synced: true, entryCount: synced.entryCount });
      } catch (error) {
        results.push({
          monthKey,
          synced: false,
          error: error instanceof Error ? error.message : "Unknown sync error"
        });
      }
    }

    return {
      checked: pendingMonths.length,
      synced: results.filter((result) => result.synced).length,
      results
    };
  }
);

export const equipmentOverdueDaily = inngest.createFunction(
  {
    id: "equipment-overdue-daily"
  },
  {
    cron: "0 16 * * *"
  },
  async () => {
    return runEquipmentOverdueJob();
  }
);

export const hubDbBackupHourly = inngest.createFunction(
  {
    id: "hub-db-backup-hourly",
    concurrency: 1
  },
  [{ cron: "0 * * * *" }, { event: "hub/backup.requested" }],
  async () => {
    return runConfiguredHubBackup();
  }
);

export const packageReviewRemindersHourly = inngest.createFunction(
  {
    id: "package-review-reminders-hourly",
    concurrency: 1
  },
  {
    cron: "0 * * * *"
  },
  async ({ step }) => {
    if (await loadReviewRemindersPaused()) return { paused: true };
    // One step each, so a slow or failing kind doesn't hold up (or re-send) the others.
    return {
      initialCut: await step.run("initial-cut", () => runPackageReviewReminders()),
      aRoll: await step.run("a-roll", () => runARollReviewReminders()),
      participation: await step.run("participation-docks", () => runParticipationDockReminders())
    };
  }
);

/** 07:30 Pacific: remind group members of a stage due tomorrow (after their own extension) that isn't turned in. */
export const stageDeadlineRemindersDaily = inngest.createFunction(
  {
    id: "stage-deadline-reminders-daily",
    concurrency: 1
  },
  {
    cron: "TZ=America/Los_Angeles 30 7 * * *"
  },
  async () => {
    return runStageDeadlineReminders();
  }
);

const LIVESTREAM_REMINDER_BATCH = 15;

/** 08:00 Pacific Fridays, in the two weeks before livestream grades post: students short of the required hours. */
export const livestreamHoursRemindersWeekly = inngest.createFunction(
  {
    id: "livestream-hours-reminders-weekly",
    concurrency: 1
  },
  {
    cron: "TZ=America/Los_Angeles 0 8 * * 5"
  },
  async ({ step }) => {
    const selected = await step.run("select", () => selectLivestreamHoursReminders());
    if (!selected.semesterLabel) return { sent: 0, reason: "outside the reminder window" };
    let sent = 0;
    for (let start = 0; start < selected.nudges.length; start += LIVESTREAM_REMINDER_BATCH) {
      const batch = await step.run(`send-${start}`, () =>
        sendLivestreamHoursReminders({
          nudges: selected.nudges.slice(start, start + LIVESTREAM_REMINDER_BATCH),
          events: selected.events,
          semesterLabel: selected.semesterLabel!
        })
      );
      sent += batch.sent;
    }
    return { sent, due: selected.nudges.length };
  }
);

/** Show manager confirms the filmed show's roles; emails every 3 hours until then. Runs at :30 (1st period ends 10:30); none 9 PM to 7 AM Pacific. */
export const showRolesConfirmReminders = inngest.createFunction(
  {
    id: "show-roles-confirm-reminders",
    concurrency: 1
  },
  {
    cron: "TZ=America/Los_Angeles 30 7-20 * * *"
  },
  async () => {
    return runShowRolesConfirmReminders();
  }
);

/** 18:00 Pacific: one reminder when tomorrow's show had an automatic edit but isn't scheduled on YouTube yet. */
export const showEditReminderDaily = inngest.createFunction(
  {
    id: "show-edit-reminder-daily",
    concurrency: 1
  },
  {
    cron: "TZ=America/Los_Angeles 0 18 * * *"
  },
  async () => {
    return runShowEditReminders();
  }
);

/** 19:00 Pacific: refetch A2 (the bulletin) in the teleprompter of a show filmed tomorrow. */
export const teleprompterBulletinNightBefore = inngest.createFunction(
  {
    id: "teleprompter-bulletin-night-before",
    concurrency: 1
  },
  {
    cron: "TZ=America/Los_Angeles 0 19 * * *"
  },
  async () => {
    return refreshTomorrowBulletins();
  }
);

/** 21:00 Pacific: remind each anchor of a show filmed tomorrow, and tomorrow's PA announcers. */
export const anchorRemindersNightBefore = inngest.createFunction(
  {
    id: "anchor-reminders-night-before",
    concurrency: 1
  },
  {
    cron: "TZ=America/Los_Angeles 0 21 * * *"
  },
  async ({ step }) => {
    return {
      anchors: await step.run("anchors", () => runAnchorReminders("night-before")),
      pa: await step.run("pa-announcers", () => runPaAnnouncerReminders("night-before"))
    };
  }
);

/** 08:00 Pacific: remind each anchor of a show filmed today, and today's PA announcers. */
export const anchorRemindersMorningOf = inngest.createFunction(
  {
    id: "anchor-reminders-morning-of",
    concurrency: 1
  },
  {
    cron: "TZ=America/Los_Angeles 0 8 * * *"
  },
  async ({ step }) => {
    return {
      anchors: await step.run("anchors", () => runAnchorReminders("morning-of")),
      pa: await step.run("pa-announcers", () => runPaAnnouncerReminders("morning-of"))
    };
  }
);

/** 19:00 Pacific Monday, Wednesday and Friday: the Class Board standings in Slack. The event posts one now (for testing). */
export const classBoardSlackStandings = inngest.createFunction(
  {
    id: "class-board-slack-standings",
    concurrency: 1
  },
  [{ cron: "TZ=America/Los_Angeles 0 19 * * 1,3,5" }, { event: "class-board/slack.requested" }],
  async () => {
    return runClassBoardSlackPost();
  }
);

/**
 * Inngest crons are fixed strings, so the holiday Slack posts can't be scheduled from dates set in
 * Admin. Instead each job runs at midnight Pacific every day in November and December, works out
 * that day's post times from the configured contest, sleeps until each one and posts.
 */
const HOLIDAY_SLACK_DAILY_CRON = "TZ=America/Los_Angeles 0 0 * 11,12 *";

/**
 * The Thanksgiving leaderboard's top five in Slack #announcements, every three hours except 3 AM
 * Pacific on the close day and the four days before it, until the board goes dark; then at the
 * reveal the winner with the final top five (src/lib/thanksgiving-slack.ts harvestSlackPostTimes;
 * 2026: Nov 1–5, then 8:00 AM Fri Nov 6). The event posts one now (for testing).
 */
export const thanksgivingSlackStandings = inngest.createFunction(
  {
    id: "thanksgiving-slack-standings",
    concurrency: 1
  },
  [{ cron: HOLIDAY_SLACK_DAILY_CRON }, { event: "thanksgiving/slack.requested" }],
  async ({ event, step }) => {
    if (event.name === "thanksgiving/slack.requested") return runHarvestSlackPost();
    const times = await step.run("post-times", async () => {
      const { thanksgiving } = await getHolidayContests();
      return slackPostTimesOn(pacificDateKey(new Date()), harvestSlackPostTimes(thanksgiving)).map((at) => at.toISOString());
    });
    for (const at of times) {
      await step.sleepUntil(`wait-${at}`, at);
      await step.run(`post-${at}`, () => runHarvestSlackPost());
    }
    return { posts: times.length };
  }
);

/**
 * The Christmas leaderboard's top five in Slack #announcements at noon Pacific on the day before
 * the close and every 3 days before that; then at the reveal (which also grants the prize) the
 * winner with the final top five (src/lib/christmas-slack.ts christmasSlackPostTimes; 2026:
 * Dec 1, 4, 7 and 10, then 8:00 AM Sat Dec 12). The event posts one now (for testing).
 */
export const christmasSlackStandings = inngest.createFunction(
  {
    id: "christmas-slack-standings",
    concurrency: 1
  },
  [{ cron: HOLIDAY_SLACK_DAILY_CRON }, { event: "christmas/slack.requested" }],
  async ({ event, step }) => {
    if (event.name === "christmas/slack.requested") return runChristmasSlackPost();
    const times = await step.run("post-times", async () => {
      const { christmas } = await getHolidayContests();
      return slackPostTimesOn(pacificDateKey(new Date()), christmasSlackPostTimes(christmas)).map((at) => at.toISOString());
    });
    for (const at of times) {
      await step.sleepUntil(`wait-${at}`, at);
      await step.run(`post-${at}`, () => runChristmasSlackPost());
    }
    return { posts: times.length };
  }
);

/**
 * 12:00 PM Pacific on Dec 15: "Your InFocus Wrapped is here" to everyone (browser push + iPhone/Mac
 * apps). The sender checks the Wrapped window itself, so later years' cron runs do nothing.
 */
export const wrappedLaunchNotify = inngest.createFunction(
  { id: "wrapped-launch-notify", concurrency: 1 },
  { cron: "TZ=America/Los_Angeles 0 12 15 12 *" },
  async ({ step }) => {
    // Separate steps, so a retry of one channel never sends the other twice.
    const web = await step.run("send-web", () => sendWrappedLaunchNotifications("web"));
    const native = await step.run("send-native", () => sendWrappedLaunchNotifications("native"));
    return { web, native };
  }
);

/** 00:00 Pacific: happy birthday in Slack #announcements for everyone born today. The event posts today's now (for testing). */
export const birthdaySlackDaily = inngest.createFunction(
  {
    id: "birthday-slack-daily",
    concurrency: 1
  },
  [{ cron: "TZ=America/Los_Angeles 0 0 * * *" }, { event: "birthdays/slack.requested" }],
  async ({ step }) => {
    // Separate steps, so the Slack calls don't follow the render in one request (birthday-slack.ts).
    const found = await step.run("find-birthdays", () => findTodaysBirthdays());
    if (found.people.length === 0) return { posted: false, reason: found.reason };
    const gif = await step.run("render-gif", async () => {
      const bytes = await renderBirthdayGif(birthdayCardNames(found.people.map((person) => person.name)));
      return Buffer.from(bytes).toString("base64");
    });
    return step.run("post-to-slack", () => postBirthdayGif(found.people, gif));
  }
);

export const producerMeetingScheduleDaily = inngest.createFunction(
  {
    id: "producer-meeting-schedule-daily"
  },
  {
    cron: "0 11 * * *"
  },
  async () => {
    return { created: await ensureUpcomingProducerMeetings() };
  }
);

/** Meeting invites as Google Calendar events (series, moved/cancelled slots, one-off meetings). One job at a time, retried. */
export const meetingInvitesSend = inngest.createFunction(
  {
    id: "meeting-invites-send",
    concurrency: 1,
    retries: 3
  },
  { event: MEETING_CALENDAR_EVENT },
  async ({ event }) => {
    return runMeetingCalendarJob(event.data);
  }
);

// Meeting reminders and meetings upkeep run every minute from the Portal Worker's own cron
// (worker.ts -> /api/service/meetings/tick), not here: Inngest runs are metered.

/** Fresh room tickets for recording Scribes (their tickets last 4 h). */
export const meetingsScribeReticket = inngest.createFunction(
  {
    id: "meetings-scribe-reticket",
    concurrency: 1
  },
  {
    cron: "7 */2 * * *"
  },
  async () => {
    return reticketScribes();
  }
);

/** The two later tries of a failed Scribe rekey (5 s, then 20 s), outside the request that noticed it. */
export const meetingScribeRekeyRetry = inngest.createFunction(
  {
    id: "meeting-scribe-rekey-retry",
    retries: 0
  },
  {
    event: SCRIBE_REKEY_RETRY_EVENT
  },
  async ({ event, step }) => {
    const meetingId = String((event.data as { meetingId?: string }).meetingId ?? "");
    if (!meetingId) return false;
    for (const [index, delay] of SCRIBE_RETRY_DELAYS_MS.entries()) {
      await step.sleep(`wait-${index}`, delay);
      if (await step.run(`rekey-${index}`, () => retryScribeRekey(meetingId))) return true;
    }
    return false;
  }
);

/** Alerts the public InFocus app about new shows, stories and live streams (was a Vercel Cron). */
export const newsAlertsEveryTenMinutes = inngest.createFunction(
  {
    id: "news-alerts-every-ten-minutes",
    concurrency: 1,
    retries: 0
  },
  {
    cron: "*/10 * * * *"
  },
  async () => {
    return runNewsAlerts();
  }
);

/** About two minutes of 4 s polls before a scan counts as stuck. */
const AI_DETECTION_POLLS = 30;

/** Pangram AI-writing check for one submitted application (src/server/applications/ai-detection.ts). */
export const applicationAiDetection = inngest.createFunction(
  {
    id: "application-ai-detection",
    // Gentle on the one Pangram login; one run per application so results never interleave.
    concurrency: [{ limit: 2 }, { key: "event.data.applicationId", limit: 1 }],
    retries: 2
  },
  {
    event: AI_DETECTION_EVENT
  },
  async ({ event, step }) => {
    const applicationId = String((event.data as { applicationId?: string }).applicationId ?? "");
    if (!applicationId) return { scanned: 0 };
    const pending = await step.run("plan", () => planAiDetection(applicationId));
    for (const { key, hash } of pending) {
      const taskId = await step.run(`submit-${key}`, () => submitAiDetection(applicationId, key, hash));
      if (!taskId) continue;
      let done = false;
      for (let attempt = 0; attempt < AI_DETECTION_POLLS && !done; attempt += 1) {
        await step.sleep(`wait-${key}-${attempt}`, "4s");
        done = await step.run(`poll-${key}-${attempt}`, () => pollAiDetection(applicationId, key, hash, taskId));
      }
      if (!done) await step.run(`timeout-${key}`, () => recordAiDetectionFailure(applicationId, key, hash, "Pangram took too long. Run Check AI writing again."));
    }
    return { scanned: pending.length };
  }
);

export const inngestFunctions = [
  discoverYoutubePublications,
  publishYoutubePackage,
  bunnyWebhookProcessed,
  purgeExpiredTrash,
  purgeStaleVideoVersions,
  autoSyncMasterCalendar,
  equipmentOverdueDaily,
  hubDbBackupHourly,
  refreshAssociateFeedbackDaily,
  packageReviewRemindersHourly,
  stageDeadlineRemindersDaily,
  livestreamHoursRemindersWeekly,
  showRolesConfirmReminders,
  showEditReminderDaily,
  teleprompterBulletinNightBefore,
  anchorRemindersNightBefore,
  anchorRemindersMorningOf,
  classBoardSlackStandings,
  thanksgivingSlackStandings,
  christmasSlackStandings,
  wrappedLaunchNotify,
  birthdaySlackDaily,
  producerMeetingScheduleDaily,
  meetingInvitesSend,
  meetingsScribeReticket,
  generateIdeasDaily,
  syncCoverageDaily,
  coverageLeanCheck,
  syncSchoolCalendarDaily,
  meetingScribeRekeyRetry,
  newsAlertsEveryTenMinutes,
  applicationAiDetection
];
