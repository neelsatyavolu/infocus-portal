import type { Application as ApplicationRow, ApplicationRound, Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { answersSchema, cleanAnswers, parseAnswers, validateForSubmit, type ApplicationAnswers } from "@/src/lib/applications/answers";
import { applicantConfig, parseApplicationConfig } from "@/src/lib/applications/config";
import { isReleased, windowState } from "@/src/lib/applications/desk";
import { numberedSlots, slotDay, slotLabel } from "@/src/lib/applications/interviews";
import { typingBatchEntry, type TypingBatch } from "@/src/lib/applications/typing-log";
import { applicationVideoDir, isOwnVideoPath, VIDEO_MAX_BYTES, videoExtension } from "@/src/lib/applications/video";
import { nasMintUploadSession } from "@/src/lib/nas-storage";
import { prisma } from "@/src/lib/prisma";
import type { ApplicationsViewer } from "@/src/server/applications/access";
import { queueAiDetection } from "@/src/server/applications/ai-detection";
import { applicantRound, audit, getRoundOrThrow } from "@/src/server/applications/rounds";
import { applicationVideoUrl } from "@/src/server/applications/video";

/**
 * The applicant side. An applicant only ever reads their own application. Reviewers who open the
 * form get a test application (isMock) that ignores the window, so they can try it before it opens.
 * The hidden Test Student applies like any student, but its applications are tagged Mock too.
 * Students see a published round as soon as it's published; they can apply once it opens.
 */

/** The typing log is big and never goes back to applicants, so nothing here loads it. */
type Application = Omit<ApplicationRow, "typingLog">;
const WITHOUT_LOG = { typingLog: true } as const;
/** Far above any real applicant's log (about 100 KB); stops a script from filling the row. */
const TYPING_LOG_MAX_BYTES = 3_000_000;

/** Test copies tagged Mock: reviewers' previews and the Test Student's applications. */
function isTestCopy(viewer: ApplicationsViewer) {
  return viewer.isReviewer || viewer.isTest;
}

function editWindow(viewer: ApplicationsViewer, round: ApplicationRound, application: Application | null) {
  const window = viewer.isReviewer
    ? { opened: true, deadline: round.dueAt, beforeDeadline: true, canEdit: true }
    : windowState({ status: round.status, opensAt: round.opensAt, dueAt: round.dueAt, extensionUntil: application?.extensionUntil });
  // Once a release is set, decisions are frozen, so applicants can't change or add an application.
  // A reviewer's preview is a mock test copy, so it stays usable.
  return round.releaseAt && !viewer.isReviewer ? { ...window, canEdit: false } : window;
}

/** The applicant's own decision, only once released. */
function releasedDecision(round: ApplicationRound, application: Application) {
  if (application.isMock && !application.userId) return null;
  if (!isReleased(round.releaseAt) || !application.decisionKey || application.status !== "SUBMITTED") return null;
  const option = parseApplicationConfig(round.config).decisions.find((decision) => decision.key === application.decisionKey);
  if (!option) return null;
  return { label: option.label, message: application.decisionMessage?.trim() || option.message, tone: option.tone };
}

export async function getApplicantHome(viewer: ApplicationsViewer) {
  const [rounds, mine] = await Promise.all([
    prisma.applicationRound.findMany({ where: { status: { not: "DRAFT" } }, orderBy: { dueAt: "desc" } }),
    prisma.application.findMany({ where: { userId: viewer.userId }, include: { round: true }, omit: WITHOUT_LOG })
  ]);
  const byRound = new Map(mine.map((application) => [application.roundId, application]));
  const shown = new Map<string, ApplicationRound>();
  // Published rounds show before they open (with their open date), so students can read ahead.
  for (const round of rounds) if (round.status === "PUBLISHED") shown.set(round.id, round);
  // Reviewers also see hidden drafts here, so they can preview the student form before publishing.
  if (viewer.isReviewer) {
    const drafts = await prisma.applicationRound.findMany({ where: { status: "DRAFT" }, orderBy: { dueAt: "desc" } });
    for (const round of drafts) shown.set(round.id, round);
  }
  for (const application of mine) if (application.round.status !== "DRAFT" || viewer.isReviewer) shown.set(application.roundId, application.round);

  return [...shown.values()].map((round) => {
    const application = byRound.get(round.id) ?? null;
    const window = editWindow(viewer, round, application);
    return {
      id: round.id,
      title: round.title,
      positionLabel: round.positionLabel,
      dueAt: (application?.extensionUntil && application.extensionUntil > round.dueAt ? application.extensionUntil : round.dueAt).toISOString(),
      canEdit: window.canEdit,
      // Set while the round hasn't opened yet, so the list can say when it opens.
      opensAt: !window.opened && round.status === "PUBLISHED" && round.opensAt ? round.opensAt.toISOString() : null,
      status: application?.status ?? null,
      submittedAt: application?.submittedAt?.toISOString() ?? null,
      decision: application ? releasedDecision(round, application) : null
    };
  });
}

export async function getMyApplication(viewer: ApplicationsViewer, roundId: string) {
  const round = await getRoundOrThrow(roundId);
  const application = await prisma.application.findUnique({ where: { roundId_userId: { roundId, userId: viewer.userId } }, omit: WITHOUT_LOG });
  if (!viewer.isReviewer && !application && round.status !== "PUBLISHED") {
    throw new Error("NOT_FOUND");
  }
  const window = editWindow(viewer, round, application);
  const answers = application ? parseAnswers(application.answers) : null;
  return {
    round: applicantRound(round),
    videoUrl: await applicationVideoUrl(answers?.video ?? null),
    preview: viewer.isReviewer,
    applicantName: viewer.name,
    window: { canEdit: window.canEdit, deadline: window.deadline.toISOString(), opened: window.opened, opensAt: round.opensAt?.toISOString() ?? null },
    application: application
      ? {
          status: application.status,
          answers: answers ?? parseAnswers(application.answers),
          attested: application.attested,
          submittedAt: application.submittedAt?.toISOString() ?? null,
          version: application.version,
          updatedAt: application.updatedAt.toISOString()
        }
      : null,
    decision: application ? releasedDecision(round, application) : null,
    interview: application ? applicantInterview(round, application) : null
  };
}

/** The applicant's interview slot, once they've submitted and been placed in one. */
function applicantInterview(round: ApplicationRound, application: Application) {
  if (application.status !== "SUBMITTED" || !application.interviewSlot) return null;
  const slot = numberedSlots(parseApplicationConfig(round.config).interviewSlots).find((item) => item.id === application.interviewSlot);
  return slot ? { day: slotDay(slot.date), number: slot.number, time: slot.time.trim(), label: slotLabel(slot) } : null;
}

export type MyApplicationView = Awaited<ReturnType<typeof getMyApplication>>;

async function loadForEdit(viewer: ApplicationsViewer, roundId: string) {
  const round = await getRoundOrThrow(roundId);
  const application = await prisma.application.findUnique({ where: { roundId_userId: { roundId, userId: viewer.userId } }, omit: WITHOUT_LOG });
  if (!viewer.isReviewer && !application && round.status === "DRAFT") throw new Error("NOT_FOUND");
  const window = { ...editWindow(viewer, round, application), released: Boolean(round.releaseAt) && !viewer.isReviewer };
  return { round, application, window };
}

function cannotEdit(window: { opened: boolean; deadline: Date; released: boolean }) {
  if (window.released) return "Decisions for this round are set, so applications are locked.";
  return window.opened ? closedMessage(window.deadline) : "This application isn't open yet.";
}

function closedMessage(deadline: Date) {
  const when = deadline.toLocaleString("en-US", {
    timeZone: "America/Los_Angeles",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  });
  return `Applications closed on ${when} (Pacific).`;
}

/** A video path must point inside the applicant's own folder, so no one can claim someone else's file. */
function assertOwnVideo(answers: ApplicationAnswers, roundId: string, userId: string) {
  if (answers.video && !isOwnVideoPath(answers.video.path, roundId, userId)) throw new Error("That video upload isn't yours. Upload it again.");
}

/** A Drive upload session for the applicant's video, into their own folder under a fresh name. */
export async function startVideoUpload(viewer: ApplicationsViewer, roundId: string, file: { name: string; size: number }) {
  const { round, application, window } = await loadForEdit(viewer, roundId);
  if (parseApplicationConfig(round.config).kind === "manager") throw new Error("This application doesn't take a video.");
  if (!window.canEdit) throw new Error(cannotEdit(window));
  if (application?.status === "SUBMITTED") throw new Error("Your application is submitted. Unsubmit it to change your video.");
  const ext = videoExtension(file.name);
  if (!ext) throw new Error("Upload an .mp4, .mov, .m4v or .webm video.");
  if (file.size <= 0 || file.size > VIDEO_MAX_BYTES) throw new Error("Videos can be up to 2 GB. Export a smaller file and try again.");
  const path = `${applicationVideoDir(round.id, viewer.userId)}/video-${randomUUID()}.${ext}`;
  const session = await nasMintUploadSession(path);
  await audit(round.id, application?.id ?? null, viewer.userId, "application.video-upload", { size: file.size });
  return { provider: session.provider, path: session.path, token: session.token, uploadUrl: session.uploadUrl, expiresAt: session.expiresAt };
}

type DraftInput = { answers?: unknown; attested: boolean; typing?: TypingBatch };

/** Adds a batch to a draft's typing log: one atomic jsonb merge, so two tabs can't overwrite each other. */
async function appendTyping(applicationId: string, typing: TypingBatch | undefined) {
  if (!typing) return;
  const patch = JSON.stringify(typingBatchEntry(typing));
  await prisma.$executeRaw`UPDATE "applications" SET "typingLog" = COALESCE("typingLog", '{}'::jsonb) || ${patch}::jsonb WHERE "id" = ${applicationId} AND "status" = 'DRAFT' AND octet_length(COALESCE("typingLog"::text, '')) < ${TYPING_LOG_MAX_BYTES}`;
}

/** The first batch, when the application row is being created with it. */
function firstTyping(typing: TypingBatch | undefined) {
  return typing ? { typingLog: typingBatchEntry(typing) as unknown as Prisma.InputJsonValue } : {};
}

export async function saveDraft(viewer: ApplicationsViewer, roundId: string, input: DraftInput) {
  const { round, application, window } = await loadForEdit(viewer, roundId);
  if (!window.canEdit) throw new Error(cannotEdit(window));
  if (application?.status === "SUBMITTED") throw new Error("Your application is submitted. Unsubmit it to make changes.");
  const answers = answersSchema.parse(input.answers);
  assertOwnVideo(answers, round.id, viewer.userId);
  const data = { answers: answers as unknown as Prisma.InputJsonValue, attested: input.attested };
  if (!application) {
    const created = await prisma.application.create({
      data: { roundId: round.id, userId: viewer.userId, isMock: isTestCopy(viewer), ...data, ...firstTyping(input.typing) },
      select: { updatedAt: true }
    });
    return { updatedAt: created.updatedAt.toISOString() };
  }
  await appendTyping(application.id, input.typing);
  // Only ever overwrite a draft: a late autosave from another tab must not touch a submitted copy.
  const { count } = await prisma.application.updateMany({ where: { id: application.id, status: "DRAFT" }, data });
  if (count === 0) throw new Error("Your application is submitted. Unsubmit it to make changes.");
  return { updatedAt: new Date().toISOString() };
}

export async function submitApplication(viewer: ApplicationsViewer, roundId: string, input: DraftInput) {
  const { round, application, window } = await loadForEdit(viewer, roundId);
  if (!window.canEdit) throw new Error(cannotEdit(window));
  if (application?.status === "SUBMITTED") throw new Error("Your application is already submitted.");
  const answers = cleanAnswers(answersSchema.parse(input.answers));
  assertOwnVideo(answers, round.id, viewer.userId);
  const problems = validateForSubmit(answers, applicantConfig(parseApplicationConfig(round.config)), input.attested);
  if (problems.length) throw new Error(problems[0]!.message);
  const data = {
    answers: answers as unknown as Prisma.InputJsonValue,
    attested: true,
    status: "SUBMITTED" as const,
    submittedAt: new Date(),
    version: { increment: 1 }
  };
  let saved;
  if (application) {
    await appendTyping(application.id, input.typing);
    const { count } = await prisma.application.updateMany({ where: { id: application.id, status: "DRAFT" }, data });
    if (count === 0) throw new Error("Your application is already submitted.");
    saved = await prisma.application.findUniqueOrThrow({ where: { id: application.id }, omit: WITHOUT_LOG });
  } else {
    saved = await prisma.application.create({ data: { roundId: round.id, userId: viewer.userId, isMock: isTestCopy(viewer), ...data, ...firstTyping(input.typing), version: 1 } });
  }
  await audit(round.id, saved.id, viewer.userId, "application.submit", { version: saved.version });
  if (!saved.isMock) await queueAiDetection(saved.id);
  return { submittedAt: saved.submittedAt?.toISOString() ?? null, version: saved.version };
}

export async function unsubmitApplication(viewer: ApplicationsViewer, roundId: string) {
  const { round, application, window } = await loadForEdit(viewer, roundId);
  if (!application || application.status !== "SUBMITTED") throw new Error("There's no submitted application to unsubmit.");
  if (!round.allowUnsubmit && !viewer.isReviewer) throw new Error("This application can't be unsubmitted.");
  if (!window.canEdit) throw new Error(closedMessage(window.deadline));
  if (round.releaseAt && !viewer.isReviewer) throw new Error("Decisions are already set for release.");
  await prisma.application.update({ where: { id: application.id }, data: { status: "DRAFT" } });
  await audit(round.id, application.id, viewer.userId, "application.unsubmit", { version: application.version });
}
