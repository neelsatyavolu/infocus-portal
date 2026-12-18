import { Prisma } from "@prisma/client";
import { semesterBounds, semesterForDate, type AcademicSemester } from "@/src/lib/livestream";
import { cycleSemesterTerm, semesterCycleNumberFilter } from "@/src/lib/package-grades";
import { parseProgramConfig, type ProgramConfig } from "@/src/lib/program-config";
import { prisma } from "@/src/lib/prisma";
import { parseCycleProjectNumber } from "@/src/lib/project-folders";
import { CUSTOM_QUEUE_CYCLE_NUMBER } from "@/src/lib/publishing-queue";
import { todayDateKey } from "@/src/lib/show-assignment";
import { getClassPolicy } from "@/src/server/class-policy";
import { semesterGradesForReset } from "@/src/server/semester-grades";
import {
  SEMESTER_RESET_CATEGORIES,
  type SemesterResetCategory,
  withImpliedSemesterCategories
} from "@/src/lib/semester-reset";

export type SemesterTerm = 1 | 2;

export const SEMESTER_RESET_CONFIRM = { 1: "RESET S1", 2: "RESET S2" } as const satisfies Record<SemesterTerm, string>;

export class SemesterResetError extends Error {
  status: number;

  constructor(message: string, status = 409) {
    super(message);
    this.status = status;
  }
}

/** S1 is stored as cycles 1–3, S2 as cycles 4 and up (src/lib/package-grades.ts). */
function cycleRange(term: SemesterTerm): Prisma.IntFilter {
  return semesterCycleNumberFilter(term);
}

/**
 * A package the publishing queue still needs: it has a Final Cut, is queued, or has a YouTube
 * upload. These stay (moved to the queue's cycle 0) with their members, Final Cut and queue data.
 */
const QUEUE_PACKAGE = {
  OR: [
    { finalCutMediaItemId: { not: null } },
    { queuedForAirAt: { not: null } },
    { youtubePublication: { isNot: null } }
  ]
} satisfies Prisma.PackageProgressRowWhereInput;

/** The semester's "Cycle N" Drive projects, where package uploads live. */
async function semesterCycleProjectIds(term: SemesterTerm) {
  const projects = await prisma.project.findMany({ where: { name: { startsWith: "Cycle " } }, select: { id: true, name: true } });
  return projects
    .filter((project) => {
      const cycleNumber = parseCycleProjectNumber(project.name);
      return cycleNumber !== null && cycleSemesterTerm(cycleNumber) === term;
    })
    .map((project) => project.id);
}

/**
 * A-roll/B-roll clips and Initial Cuts of the semester: linked to its packages, or anywhere in its
 * cycle projects (uploads that were never linked to a stage, replaced clips). Never a Final Cut:
 * one a package points at, or a file in a package's Final Cut folder.
 */
function semesterMediaWhere(cycleNumber: Prisma.IntFilter, cycleProjectIds: string[]): Prisma.MediaItemWhereInput {
  return {
    deletedAt: null,
    finalCutForRows: { none: {} },
    OR: [
      { cycleStageLinks: { some: { row: { cycleNumber } } } },
      { initialCutForRows: { some: { cycleNumber } } },
      {
        projectId: { in: cycleProjectIds },
        OR: [{ folderId: null }, { folder: { NOT: { name: { endsWith: "Final Cut" } } } }]
      }
    ]
  };
}

/** The dates of `term` in the school year the reset happens in. */
async function semesterDates(term: SemesterTerm, now: Date): Promise<AcademicSemester> {
  const policy = await getClassPolicy();
  return semesterBounds(semesterForDate(now, policy).academicYearStart, term, policy);
}

/** Livestreams of the semester that have started; upcoming ones stay. Deleting one takes its crew, sign-ups and graphics. */
function semesterLivestreamWhere(dates: AcademicSemester, now: Date): Prisma.LivestreamEventWhereInput {
  const end = dates.end.getTime() < now.getTime() ? dates.end : now;
  return { startsAt: { gte: dates.start, lte: end } };
}

function participationDateWhere(dates: AcademicSemester) {
  return { date: { gte: dates.start, lte: dates.end } };
}

export type SemesterResetSummary = {
  term: SemesterTerm;
  packagesKept: number;
  packagesDeleted: number;
  mediaRemoved: number;
  grades: number;
  extensionRequests: number;
  producerNotes: number;
  /** Cycles whose focus and dates are cleared. */
  cycles: number;
  livestreams: number;
  /** Participation days (one per student and day). */
  participation: number;
  /** Set when this semester can't be reset yet (it is the current one). Preview only. */
  blockedReason?: string | null;
};

async function loadConfig() {
  const row = await prisma.programSetting.findUnique({ where: { id: "singleton" }, select: { config: true } });
  return parseProgramConfig(row?.config);
}

/**
 * Why `term` can't be reset yet, else null. Semester 1 resets once its last turn-in day has
 * passed (or, with no turn-in day, from the S2 first show), and the reset is what turns on
 * semester 2. Semester 2 resets after semester 1 has been, once its own last turn-in day has passed.
 */
export function semesterResetBlockedReason(term: SemesterTerm, config: Pick<ProgramConfig, "schoolYears" | "semesterOneResetAt">, today: string) {
  const year = config.schoolYears.find((entry) => entry.firstDay <= today && today <= entry.lastDay);
  if (term === 1) {
    if (config.semesterOneResetAt) return "Semester 1 has already been reset. Semester 2 is on.";
    const lastDay = year?.firstSemesterLastWorkDay;
    if (lastDay && today <= lastDay) return `Semester 1 can be reset after its last turn-in day (${lastDay}).`;
    const s2Show = year?.secondSemesterFirstShowDate;
    if (!lastDay && s2Show && today < s2Show) return `Semester 1 can be reset from the semester 2 first show (${s2Show}).`;
    return null;
  }
  if (!config.semesterOneResetAt) return "Reset semester 1 first. Semester 2 hasn't started.";
  const lastDay = year?.secondSemesterLastWorkDay;
  if (lastDay && today <= lastDay) return `Semester 2 can be reset after its last turn-in day (${lastDay}).`;
  return null;
}

async function currentSemesterReason(term: SemesterTerm) {
  return semesterResetBlockedReason(term, await loadConfig(), todayDateKey());
}

/** What a reset of `term` would remove, for the confirm dialog. */
export async function previewSemesterReset(term: SemesterTerm): Promise<SemesterResetSummary> {
  const cycleNumber = cycleRange(term);
  const now = new Date();
  const [cycleProjectIds, dates] = await Promise.all([semesterCycleProjectIds(term), semesterDates(term, now)]);
  const [packagesKept, packagesTotal, mediaRemoved, grades, extensionRequests, producerNotes, cycles, livestreams, participation, blockedReason] = await Promise.all([
    prisma.packageProgressRow.count({ where: { cycleNumber, ...QUEUE_PACKAGE } }),
    prisma.packageProgressRow.count({ where: { cycleNumber } }),
    prisma.mediaItem.count({ where: semesterMediaWhere(cycleNumber, cycleProjectIds) }),
    prisma.packageGrade.count({ where: { cycleNumber } }),
    prisma.packageExtensionRequest.count({ where: { cycleNumber } }),
    prisma.memberProducerNote.count({ where: { cycleNumber } }),
    prisma.packageCycle.count({ where: { cycleNumber } }),
    prisma.livestreamEvent.count({ where: semesterLivestreamWhere(dates, now) }),
    prisma.participationEntry.count({ where: participationDateWhere(dates) }),
    currentSemesterReason(term)
  ]);
  return {
    term,
    packagesKept,
    packagesDeleted: packagesTotal - packagesKept,
    mediaRemoved,
    grades,
    extensionRequests,
    producerNotes,
    cycles,
    livestreams,
    participation,
    blockedReason
  };
}

/**
 * Clears a finished semester so its cycle numbers start fresh, in one transaction:
 * - A-roll/B-roll clips and Initial Cuts go to Recently deleted (the nightly purge removes the
 *   files from Drive 7 days later, so a mistake can still be restored).
 * - Packages the publishing queue needs move to cycle 0 with their members, Final Cut, toss,
 *   bylines, show date and YouTube record; their stage work (comments, approvals, proofs of
 *   contact, scores, votes, chats) is deleted.
 * - Every other package of the semester is deleted, with its roster.
 * - Grades, grade history, extension requests and per-cycle producer notes are deleted, and the
 *   cycles' focus and dates are cleared.
 * - Every student's final grade is saved first (or the finalized ones kept) for 14 days
 *   (src/server/semester-grades.ts), so the Grade Editor and students can still see them.
 * - Resetting semester 1 turns on semester 2's cycles; resetting semester 2 goes back to semester 1.
 * Members, general producer notes, the publishing queue and everything outside package cycles stay.
 */
type ResetOp = { count?: Exclude<keyof SemesterResetSummary, "term" | "packagesKept" | "blockedReason">; op: Prisma.PrismaPromise<unknown> };

/** The package work: queue packages keep their row (moved to cycle 0), every other package is deleted. */
function packageOps(cycleNumber: Prisma.IntFilter, keptIds: string[]): ResetOp[] {
  const keptRows = { rowId: { in: keptIds } };
  return [
    { op: prisma.packageStageMedia.deleteMany({ where: keptRows }) },
    { op: prisma.packageStageComment.deleteMany({ where: keptRows }) },
    { op: prisma.packageStageCommentRead.deleteMany({ where: keptRows }) },
    { op: prisma.packageProofOfContact.deleteMany({ where: keptRows }) },
    { op: prisma.packageFinalCutScore.deleteMany({ where: keptRows }) },
    { op: prisma.packageOfCycleVote.deleteMany({ where: keptRows }) },
    { op: prisma.packageReviewNotice.deleteMany({ where: { progressRowId: { in: keptIds } } }) },
    { op: prisma.packageApproval.deleteMany({ where: { progressRowId: { in: keptIds } } }) },
    { op: prisma.hubChat.deleteMany({ where: { packageRowId: { in: keptIds } } }) },
    {
      op: prisma.packageProgressRow.updateMany({
        where: { id: { in: keptIds } },
        data: { cycleNumber: CUSTOM_QUEUE_CYCLE_NUMBER, initialCutMediaItemId: null, stageNotes: Prisma.DbNull, packageOfCycleAt: null }
      })
    },
    // Cascades to members and the rest of each package's stage work.
    { count: "packagesDeleted", op: prisma.packageProgressRow.deleteMany({ where: { cycleNumber } }) }
  ];
}

function livestreamOps(dates: AcademicSemester, now: Date): ResetOp[] {
  return [
    { count: "livestreams", op: prisma.livestreamEvent.deleteMany({ where: semesterLivestreamWhere(dates, now) }) },
    { op: prisma.livestreamGradeOverride.deleteMany({ where: { semester: dates.label } }) }
  ];
}

function participationOps(dates: AcademicSemester): ResetOp[] {
  return [
    { count: "participation", op: prisma.participationEntry.deleteMany({ where: participationDateWhere(dates) }) },
    { op: prisma.participationGradeRequestItem.deleteMany({ where: participationDateWhere(dates) }) },
    // Requests left with no days.
    { op: prisma.participationGradeRequest.deleteMany({ where: { items: { none: {} } } }) }
  ];
}

function cycleOps(cycleNumber: Prisma.IntFilter): ResetOp[] {
  return [
    {
      count: "cycles",
      op: prisma.packageCycle.updateMany({
        where: { cycleNumber },
        data: {
          focus: "",
          pitchingDate: null,
          proofOfContactDate: null,
          aRollBRollDate: null,
          initialCutDate: null,
          finalCutDate: null,
          packageOfCycleReleasedAt: null
        }
      })
    },
    {
      op: prisma.programSetting.updateMany({
        where: { classBoardCycleNumber: cycleNumber },
        data: { classBoardCycleNumber: null }
      })
    }
  ];
}

/**
 * Clears a finished semester, in one transaction, removing only the picked `categories` (all when
 * left out; see src/lib/semester-reset.ts, packages always bring videos and extension requests):
 * - videos: A-roll/B-roll clips and Initial Cuts go to Recently deleted (the nightly purge removes
 *   the files from Drive 7 days later, so a mistake can still be restored). Never a Final Cut.
 * - packages: packages the publishing queue needs move to cycle 0 with their members, Final Cut,
 *   toss, bylines, show date and YouTube record; their stage work (comments, approvals, proofs of
 *   contact, scores, votes, chats) is deleted. Every other package of the semester is deleted,
 *   with its roster.
 * - grades (with history), extensions, notes (per-cycle producer notes), cycles (focus and dates).
 * - livestreams: the semester's started livestreams (crews, sign-ups, hours) and Grade Editor
 *   livestream scores; participation: participation days and grade requests in the semester's dates.
 * Always: every student's final grade is saved first (or the finalized ones kept) for 14 days
 * (src/server/semester-grades.ts), and resetting semester 1 turns on semester 2's cycles;
 * resetting semester 2 goes back to semester 1.
 * Members, general producer notes and the publishing queue stay.
 */
export async function resetSemester(input: {
  term: SemesterTerm;
  actorUserId: string;
  categories?: readonly SemesterResetCategory[];
}): Promise<SemesterResetSummary> {
  const blockedReason = await currentSemesterReason(input.term);
  if (blockedReason) {
    throw new SemesterResetError(blockedReason);
  }
  const picked = new Set(withImpliedSemesterCategories(input.categories ?? SEMESTER_RESET_CATEGORIES));
  const cycleNumber = cycleRange(input.term);
  const keptIds = picked.has("packages")
    ? (await prisma.packageProgressRow.findMany({ where: { cycleNumber, ...QUEUE_PACKAGE }, select: { id: true } })).map(
        (row) => row.id
      )
    : [];
  const resetAt = new Date();
  const [cycleProjectIds, dates] = await Promise.all([semesterCycleProjectIds(input.term), semesterDates(input.term, resetAt)]);
  const savedGrades = await semesterGradesForReset(input.term, resetAt);
  const nextConfig: ProgramConfig = {
    ...(await loadConfig()),
    semesterOneResetAt: input.term === 1 ? resetAt.toISOString() : null,
    semesterGrades: savedGrades
  };

  const ops: ResetOp[] = [
    // First, while the rows still link the media.
    ...(picked.has("videos")
      ? [
          {
            count: "mediaRemoved",
            op: prisma.mediaItem.updateMany({
              where: semesterMediaWhere(cycleNumber, cycleProjectIds),
              data: { deletedAt: resetAt, deletedById: input.actorUserId }
            })
          } satisfies ResetOp
        ]
      : []),
    ...(picked.has("packages") ? packageOps(cycleNumber, keptIds) : []),
    ...(picked.has("extensions")
      ? [{ count: "extensionRequests", op: prisma.packageExtensionRequest.deleteMany({ where: { cycleNumber } }) } satisfies ResetOp]
      : []),
    // Cascades to grade history.
    ...(picked.has("grades")
      ? [{ count: "grades", op: prisma.packageGrade.deleteMany({ where: { cycleNumber } }) } satisfies ResetOp]
      : []),
    ...(picked.has("notes")
      ? [{ count: "producerNotes", op: prisma.memberProducerNote.deleteMany({ where: { cycleNumber } }) } satisfies ResetOp]
      : []),
    ...(picked.has("cycles") ? cycleOps(cycleNumber) : []),
    ...(picked.has("livestreams") ? livestreamOps(dates, resetAt) : []),
    ...(picked.has("participation") ? participationOps(dates) : []),
    {
      op: prisma.programSetting.update({
        where: { id: "singleton" },
        data: { config: nextConfig as unknown as Prisma.InputJsonValue }
      })
    }
  ];

  const results = await prisma.$transaction(ops.map((entry) => entry.op));
  const summary: SemesterResetSummary = {
    term: input.term,
    packagesKept: keptIds.length,
    packagesDeleted: 0,
    mediaRemoved: 0,
    grades: 0,
    extensionRequests: 0,
    producerNotes: 0,
    cycles: 0,
    livestreams: 0,
    participation: 0
  };
  return ops.reduce<SemesterResetSummary>((acc, entry, index) => {
    if (!entry.count) return acc;
    const { count } = results[index] as { count: number };
    return { ...acc, [entry.count]: count };
  }, summary);
}
