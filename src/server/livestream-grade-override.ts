import { sendBrandedEmails } from "@/src/lib/email";
import { prisma } from "@/src/lib/prisma";
import { sendPushToUserIds } from "@/src/server/push-notify";

/**
 * Livestream scores typed in the Grade Editor (LivestreamGradeOverride). A row replaces the
 * hours-based score for that semester everywhere, and its points may exceed the max.
 */

export async function loadLivestreamOverrides(userIds: string[], semesterLabel: string): Promise<Map<string, number>> {
  if (userIds.length === 0) return new Map();
  const rows = await prisma.livestreamGradeOverride.findMany({
    where: { userId: { in: userIds }, semester: semesterLabel },
    select: { userId: true, points: true }
  });
  return new Map(rows.map((row) => [row.userId, row.points]));
}

/** Saves a student's livestream score for a semester; null removes it (back to hours). */
export async function saveLivestreamOverride(userId: string, semesterLabel: string, points: number | null) {
  if (points === null) {
    await prisma.livestreamGradeOverride.deleteMany({ where: { userId, semester: semesterLabel } });
    return;
  }
  await prisma.livestreamGradeOverride.upsert({
    where: { userId_semester: { userId, semester: semesterLabel } },
    create: { userId, semester: semesterLabel, points },
    update: { points }
  });
}

/** Push + email (per the student's grade notification settings) after a livestream score change. */
export async function notifyLivestreamGrade(
  recipient: {
    id: string;
    email: string | null;
    notificationPreference: { emailEnabled: boolean; notificationEmail: string | null; emailGradesEnabled: boolean } | null;
  },
  points: number | null,
  maxPoints: number
) {
  const score = points === null ? "not graded yet" : `${points}/${maxPoints}`;
  const baseUrl = process.env.APP_BASE_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "";
  const gradeUrl = baseUrl ? `${baseUrl.replace(/\/+$/, "")}/grades` : "/grades";

  await sendPushToUserIds([recipient.id], { title: "Grade updated", body: `Livestream: ${score}`, url: "/grades" }, "grades");

  const preference = recipient.notificationPreference;
  const email = preference?.notificationEmail ?? recipient.email;
  if (preference?.emailEnabled && preference.emailGradesEnabled && email) {
    await sendBrandedEmails({
      recipients: [email],
      subject: "Your livestream grade was updated",
      heading: "Grade updated",
      paragraphs: ["Your livestream grade was updated.", `Livestream: ${score}`],
      ctaLabel: "Open grade viewer",
      ctaUrl: gradeUrl
    });
  }
}
