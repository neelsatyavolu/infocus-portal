import type { PackageApprovalStage } from "@prisma/client";
import { pacificDateKey } from "@/src/lib/deadlines";
import { isSeededHoliday, utcWeekdayFromDateKey } from "@/src/lib/school-schedule";
import { addDaysToDateKey } from "@/src/lib/show-assignment";

/** Reviewers are reminded after this long, and again every interval after that. */
export const REVIEW_REMINDER_INTERVAL_MS = 12 * 60 * 60 * 1000;

/** True when Monday to Friday of the week starting `monday` are all days off. */
function isWeekOff(monday: string, isDayOff: (dateKey: string) => boolean) {
  return [0, 1, 2, 3, 4].every((offset) => isDayOff(addDaysToDateKey(monday, offset)));
}

/**
 * Review reminders to producers, executives and advisers stay quiet over a break: any Monday-to-
 * Friday week with no school (Thanksgiving, winter and spring break, summer), plus the weekends on
 * either side, in Pacific time. Thanksgiving 2026 pauses Sat Nov 21 to Sun Nov 29. A single
 * holiday doesn't pause them. `isDayOff` reads the school calendar (src/server/package-review-
 * reminders.ts); by default only the built-in 2026–27 holidays count.
 */
export function reviewRemindersPaused(now: Date, isDayOff: (dateKey: string) => boolean = isSeededHoliday) {
  const today = pacificDateKey(now);
  const weekday = utcWeekdayFromDateKey(today);
  if (weekday === 6) {
    return isWeekOff(addDaysToDateKey(today, 2), isDayOff) || isWeekOff(addDaysToDateKey(today, -5), isDayOff);
  }
  if (weekday === 0) {
    return isWeekOff(addDaysToDateKey(today, 1), isDayOff) || isWeekOff(addDaysToDateKey(today, -6), isDayOff);
  }
  return isWeekOff(addDaysToDateKey(today, 1 - weekday), isDayOff);
}

export type ReviewStage = "ASSOCIATE_REVIEW" | "ADVISER_REVIEW" | "EXECUTIVE_REVIEW";

const PREVIOUS_STAGE: Record<ReviewStage, PackageApprovalStage | null> = {
  ASSOCIATE_REVIEW: null,
  ADVISER_REVIEW: "ASSOCIATE_REVIEW",
  EXECUTIVE_REVIEW: "ADVISER_REVIEW"
};

export function isReviewStage(stage: PackageApprovalStage): stage is ReviewStage {
  return stage in PREVIOUS_STAGE;
}

type Signoff = { userId: string; stage: PackageApprovalStage; approved: boolean; createdAt: Date };

/**
 * When the package started waiting on this stage: the latest cut upload or the
 * previous stage's approval, whichever came last.
 */
export function reviewWaitingSince(input: { stage: ReviewStage; versionCreatedAt: Date; signoffs: Signoff[] }) {
  const previous = PREVIOUS_STAGE[input.stage];
  return input.signoffs.reduce(
    (latest, signoff) =>
      signoff.approved && signoff.stage === previous && signoff.createdAt > latest ? signoff.createdAt : latest,
    input.versionCreatedAt
  );
}

/** Which 12-hour reminder is due (1, 2, 3, …), or null before the first 12 hours pass. */
export function reviewReminderNumber(waitingSince: Date, now: Date) {
  const count = Math.floor((now.getTime() - waitingSince.getTime()) / REVIEW_REMINDER_INTERVAL_MS);
  return count >= 1 ? count : null;
}

/** Stage 3 needs several executives, so only those who haven't approved yet are reminded. */
export function executivesWhoApproved(signoffs: Signoff[], waitingSince: Date) {
  return new Set(
    signoffs
      .filter((signoff) => signoff.stage === "EXECUTIVE_REVIEW" && signoff.approved && signoff.createdAt >= waitingSince)
      .map((signoff) => signoff.userId)
  );
}

/** Dedupe key stored in PackageReviewNotice.mediaVersionId: one reminder per 12-hour window. */
export function reviewReminderKey(versionId: string, waitingSince: Date, reminderNumber: number) {
  return `reminder:${versionId}:${waitingSince.getTime()}:${reminderNumber}`;
}
