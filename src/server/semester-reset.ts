import { Prisma } from "@prisma/client";
import { semesterCycleNumberFilter } from "@/src/lib/package-grades";
import { parseProgramConfig, type ProgramConfig } from "@/src/lib/program-config";
import { prisma } from "@/src/lib/prisma";
import { CUSTOM_QUEUE_CYCLE_NUMBER } from "@/src/lib/publishing-queue";
import { todayDateKey } from "@/src/lib/show-assignment";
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

/** A-roll/B-roll clips and Initial Cuts of the semester's packages; never a Final Cut. */
function semesterMediaWhere(cycleNumber: Prisma.IntFilter): Prisma.MediaItemWhereInput {
  return {
    deletedAt: null,
    finalCutForRows: { none: {} },
    OR: [
      { cycleStageLinks: { some: { row: { cycleNumber } } } },
      { initialCutForRows: { some: { cycleNumber } } }
    ]
  };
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
  const [packagesKept, packagesTotal, mediaRemoved, grades, extensionRequests, producerNotes, cycles, blockedReason] = await Promise.all([
    prisma.packageProgressRow.count({ where: { cycleNumber, ...QUEUE_PACKAGE } }),
    prisma.packageProgressRow.count({ where: { cycleNumber } }),
    prisma.mediaItem.count({ where: semesterMediaWhere(cycleNumber) }),
    prisma.packageGrade.count({ where: { cycleNumber } }),
    prisma.packageExtensionRequest.count({ where: { cycleNumber } }),
    prisma.memberProducerNote.count({ where: { cycleNumber } }),
    prisma.packageCycle.count({ where: { cycleNumber } }),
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
        data: { cycleNumber: CUSTOM_QUEUE_CYCLE_NUMBER, initialCutMediaItemId: null, stageNotes: Prisma.DbNull }
      })
    },
    // Cascades to members and the rest of each package's stage work.
    { count: "packagesDeleted", op: prisma.packageProgressRow.deleteMany({ where: { cycleNumber } }) }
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
 * Always: every student's final grade is saved first (or the finalized ones kept) for 14 days
 * (src/server/semester-grades.ts), and resetting semester 1 turns on semester 2's cycles;
 * resetting semester 2 goes back to semester 1.
 * Members, general producer notes, the publishing queue and everything outside package cycles stay.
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
              where: semesterMediaWhere(cycleNumber),
              data: { deletedAt: new Date(), deletedById: input.actorUserId }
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
    cycles: 0
  };
  return ops.reduce<SemesterResetSummary>((acc, entry, index) => {
    if (!entry.count) return acc;
    const { count } = results[index] as { count: number };
    return { ...acc, [entry.count]: count };
  }, summary);
}
