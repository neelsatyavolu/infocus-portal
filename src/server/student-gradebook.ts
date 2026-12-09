import { livestreamRequiredHours, semesterForDate } from "@/src/lib/livestream";
import { buildParticipationWeeks, type GradebookCheckIn, type GradebookWeek } from "@/src/lib/student-gradebook";
import { prisma } from "@/src/lib/prisma";
import { getClassPolicy } from "@/src/server/class-policy";
import { completedLivestreamHoursForUser } from "@/src/server/livestream-credit";
import { loadScheduleOverrides } from "@/src/server/school-calendar-overrides";

export type StudentGradebookExtras = {
  semester: {
    label: string;
    start: string;
    end: string;
  };
  weeks: GradebookWeek[];
  livestreamHours: number;
  requiredLivestreamHours: number;
  portfolioFeedback: string;
  portfolioLink: string | null;
  checkIns: GradebookCheckIn[];
};

export async function loadGradebookExtras(
  userId: string,
  cycleNumbers: number[],
  checkIns?: GradebookCheckIn[]
): Promise<StudentGradebookExtras> {
  const policy = await getClassPolicy();
  const semester = semesterForDate(new Date(), policy);

  const [participation, portfolio, livestreamHours, overrides] = await Promise.all([
    prisma.participationEntry.findMany({
      where: {
        userId,
        date: { gte: semester.start, lte: semester.end }
      },
      select: { date: true, points: true, notes: true }
    }),
    prisma.portfolioGrade.findUnique({
      where: { userId_semester: { userId, semester: semester.label } },
      select: { feedback: true, link: true }
    }),
    completedLivestreamHoursForUser(userId, semester),
    loadScheduleOverrides()
  ]);

  return {
    semester: {
      label: semester.label,
      start: semester.start.toISOString(),
      end: semester.end.toISOString()
    },
    weeks: buildParticipationWeeks({
      semesterStart: semester.start,
      semesterEnd: semester.end,
      entries: participation,
      overrides,
      policy,
      grading: policy.grading
    }),
    livestreamHours,
    requiredLivestreamHours: livestreamRequiredHours(policy),
    portfolioFeedback: portfolio?.feedback ?? "",
    portfolioLink: portfolio?.link ?? null,
    checkIns:
      checkIns ??
      cycleNumbers.map((cycleNumber) => ({
        cycleNumber,
        pitching: false,
        proofOfContact: false,
        aRollBRoll: false,
        initialCut: false
      }))
  };
}
