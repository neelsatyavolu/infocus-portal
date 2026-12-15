import { DEFAULT_CLASS_POLICY } from "@/src/lib/class-policy";
import { extractCalendarAnchors } from "@/src/lib/calendar-show-content";
import { buildCastNameDirectory, castNameMatchesUser } from "@/src/lib/cast-name-directory";
import { acceptsChristmasCatches, CHRISTMAS_GAME, isChristmasContestOpen, type ChristmasKind } from "@/src/lib/christmas-board";
import { pacificDateKey } from "@/src/lib/deadlines";
import { isExcludedFromGrading, loadNonGradableEmails } from "@/src/lib/gradable-roster";
import { acceptsHalloweenCatches, HALLOWEEN_GAME, type HalloweenKind } from "@/src/lib/halloween-board";
import { semesterBounds, semesterForDate, livestreamRequiredHours, type AcademicSemester } from "@/src/lib/livestream";
import { LAST_S1_CYCLE_NUMBER } from "@/src/lib/package-grades";
import { PACKAGE_CATEGORY_LABELS } from "@/src/lib/package-stages";
import { prisma } from "@/src/lib/prisma";
import type { SeasonGame } from "@/src/lib/seasonal-game";
import { isContestOpen, type HarvestKind } from "@/src/lib/thanksgiving-board";
import type { WrappedHoliday, WrappedStats, WrappedTrack } from "@/src/lib/wrapped-types";
import { getClassPolicy } from "@/src/server/class-policy";
import { getHolidayContests } from "@/src/server/holiday-contests";
import { completedLivestreamHoursForUser, managedLivestreamCountsByUserIds } from "@/src/server/livestream-credit";
import { loadSeasonBoard } from "@/src/server/seasonal-scores";
import { loadHarvestBoard } from "@/src/server/thanksgiving-scores";
import {
  busiestFrom,
  catchDetail,
  fastestApprovalMinutes,
  isAired,
  readNameList,
  readRoleMap,
  showCrewStats,
  topWord,
  type CatchLabel
} from "@/src/server/wrapped-helpers";

export { topWord } from "@/src/server/wrapped-helpers";

/**
 * InFocus Wrapped: one member's semester-1 recap (src/lib/wrapped-types.ts). Every section is
 * independent and falls back to zeros on error, so one bad query never breaks the recap. Queries
 * run in small waves (at most 6 at once) to stay under the Workers outbound-connection limit.
 */

/** Most rows read for any one list (note bodies, timestamps). */
const ROW_CAP = 2000;

type Ctx = {
  userId: string;
  now: Date;
  semester: AcademicSemester;
  /** createdAt window: semester start through the earlier of its end and now. */
  window: { gte: Date; lte: Date };
  todayKey: string;
};

type UserRow = { id: string; name: string | null; nickname: string | null; email: string | null };

const EMPTY: Omit<WrappedStats, "exec"> = {
  packages: { count: 0, aired: 0, items: [] },
  uploads: { count: 0, versions: 0, mostVersions: null },
  feedbackReceived: { count: 0, topWord: null, mentions: 0 },
  notesGiven: { count: 0, topWord: null, stagesReviewed: 0, groups: 0, fastestApprovalMinutes: null },
  shows: { crewed: 0, topRole: null, anchored: 0 },
  livestreams: { hours: 0, managed: 0, isManager: false, requiredHours: 0 },
  busiest: null,
  holidays: [],
  packageOfCycle: null
};

const EMPTY_EXEC: NonNullable<WrappedStats["exec"]> = {
  members: 0,
  packagesMade: 0,
  packagesAired: 0,
  finalCutsGraded: 0,
  potcCrowned: 0,
  showsPublished: 0
};

async function safeSection<T>(section: string, userId: string, fallback: T, run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    console.error(`[wrapped] ${section} failed`, { userId, error });
    return fallback;
  }
}

function topicOf(row: { groupTopic: string; category: keyof typeof PACKAGE_CATEGORY_LABELS | null }) {
  return row.groupTopic.trim() || (row.category ? PACKAGE_CATEGORY_LABELS[row.category] : "") || "Untitled";
}

const S1_CYCLES = { lte: LAST_S1_CYCLE_NUMBER };

async function loadPackages(ctx: Ctx): Promise<Pick<WrappedStats, "packages" | "packageOfCycle">> {
  const memberships = await prisma.packageProgressMember.findMany({
    where: { userId: ctx.userId, row: { cycleNumber: S1_CYCLES } },
    select: {
      row: {
        select: { cycleNumber: true, groupTopic: true, category: true, queuedForAirAt: true, queuedForShowDate: true, packageOfCycleAt: true }
      }
    }
  });
  const rows = memberships.map((membership) => membership.row).sort((a, b) => a.cycleNumber - b.cycleNumber);
  const items = rows.map((row) => ({ cycle: row.cycleNumber, topic: topicOf(row), aired: isAired(row, ctx.todayKey) }));
  const crowned = rows.find((row) => row.packageOfCycleAt !== null);
  return {
    packages: { count: items.length, aired: items.filter((item) => item.aired).length, items },
    packageOfCycle: crowned ? { cycle: crowned.cycleNumber, topic: topicOf(crowned) } : null
  };
}

async function loadUploads(ctx: Ctx): Promise<WrappedStats["uploads"]> {
  const [items, versions] = await Promise.all([
    prisma.mediaItem.findMany({
      where: { createdById: ctx.userId, deletedAt: null, createdAt: ctx.window },
      select: { title: true, _count: { select: { versions: true } } },
      take: ROW_CAP
    }),
    prisma.mediaVersion.count({ where: { createdById: ctx.userId, createdAt: ctx.window } })
  ]);
  const most = items.reduce<(typeof items)[number] | null>((best, item) => (!best || item._count.versions > best._count.versions ? item : best), null);
  return {
    count: items.length,
    versions,
    mostVersions: most && most._count.versions > 0 ? { title: most.title, versions: most._count.versions } : null
  };
}

/** Review comments on media they made (their uploads or items they created). */
function ownMediaWhere(userId: string) {
  return { OR: [{ createdById: userId }, { mediaItem: { createdById: userId } }] };
}

async function loadFeedbackReceived(ctx: Ctx): Promise<WrappedStats["feedbackReceived"]> {
  const notMe = { OR: [{ authorId: null }, { authorId: { not: ctx.userId } }] };
  const [stageNotes, reviewNotes, commentMentions, announcementMentions] = await Promise.all([
    prisma.packageStageComment.findMany({
      where: { createdAt: ctx.window, authorId: { not: ctx.userId }, row: { members: { some: { userId: ctx.userId } } } },
      select: { body: true },
      take: ROW_CAP
    }),
    prisma.reviewComment.findMany({
      where: { createdAt: ctx.window, ...notMe, mediaVersion: ownMediaWhere(ctx.userId) },
      select: { body: true },
      take: ROW_CAP
    }),
    prisma.commentMention.count({ where: { userId: ctx.userId, createdAt: ctx.window } }),
    prisma.announcementMention.count({ where: { userId: ctx.userId, createdAt: ctx.window } })
  ]);
  const bodies = [...stageNotes, ...reviewNotes].map((note) => note.body);
  return { count: bodies.length, topWord: topWord(bodies), mentions: commentMentions + announcementMentions };
}

async function loadNotesGiven(ctx: Ctx): Promise<WrappedStats["notesGiven"]> {
  const [stageNotes, reviewNotes, signoffs] = await Promise.all([
    prisma.packageStageComment.findMany({
      where: { createdAt: ctx.window, authorId: ctx.userId, row: { members: { none: { userId: ctx.userId } } } },
      select: { body: true },
      take: ROW_CAP
    }),
    prisma.reviewComment.findMany({
      where: {
        createdAt: ctx.window,
        authorId: ctx.userId,
        mediaVersion: { mediaItem: { OR: [{ createdById: null }, { createdById: { not: ctx.userId } }] } }
      },
      select: { body: true },
      take: ROW_CAP
    }),
    prisma.packageApprovalSignoff.findMany({
      where: { userId: ctx.userId, createdAt: ctx.window },
      select: {
        createdAt: true,
        approved: true,
        approval: { select: { progressRowId: true } },
        mediaItem: { select: { versions: { select: { createdAt: true }, orderBy: { createdAt: "desc" }, take: 10 } } }
      },
      take: ROW_CAP
    })
  ]);
  const bodies = [...stageNotes, ...reviewNotes].map((note) => note.body);
  const approvals = signoffs
    .filter((signoff) => signoff.approved && signoff.mediaItem)
    .map((signoff) => ({ at: signoff.createdAt, submittedAt: signoff.mediaItem?.versions.map((version) => version.createdAt) ?? [] }));
  return {
    count: bodies.length,
    topWord: topWord(bodies),
    stagesReviewed: signoffs.length,
    groups: new Set(signoffs.map((signoff) => signoff.approval.progressRowId)).size,
    fastestApprovalMinutes: fastestApprovalMinutes(approvals)
  };
}

async function loadShows(ctx: Ctx, users: readonly UserRow[]): Promise<WrappedStats["shows"]> {
  const dates = { gte: ctx.semester.start.toISOString().slice(0, 10), lte: ctx.todayKey };
  const [shows, entries] = await Promise.all([
    prisma.showRolesShow.findMany({ where: { date: dates }, select: { date: true, assignments: true, anchors: true } }),
    prisma.masterCalendarEntry.findMany({ where: { date: dates }, select: { date: true, content: true } })
  ]);
  const contentByDate = new Map(entries.map((entry) => [entry.date, entry.content]));
  // Same precedence as The Show and the calendar feed: Master Calendar anchors win over stored picks.
  const days = shows.map((show) => {
    const content = contentByDate.get(show.date);
    const calendarAnchors = content ? extractCalendarAnchors(content) : [];
    return {
      date: show.date,
      assignments: readRoleMap(show.assignments),
      anchors: calendarAnchors.length > 0 ? calendarAnchors : readNameList(show.anchors)
    };
  });
  const directory = buildCastNameDirectory([...users]);
  return showCrewStats(days, (name) => castNameMatchesUser(directory, ctx.userId, name));
}

async function loadLivestreams(ctx: Ctx, requiredHours: number): Promise<WrappedStats["livestreams"]> {
  const [hours, managed] = await Promise.all([
    completedLivestreamHoursForUser(ctx.userId, ctx.semester),
    managedLivestreamCountsByUserIds([ctx.userId], ctx.semester)
  ]);
  return { hours, managed: managed.get(ctx.userId) ?? 0, isManager: managed.has(ctx.userId), requiredHours };
}

async function loadBusiest(ctx: Ctx): Promise<WrappedStats["busiest"]> {
  const at = { select: { createdAt: true }, take: ROW_CAP } as const;
  const lists = await Promise.all([
    prisma.activityEvent.findMany({ where: { actorId: ctx.userId, createdAt: ctx.window }, ...at }),
    prisma.mediaVersion.findMany({ where: { createdById: ctx.userId, createdAt: ctx.window }, ...at }),
    prisma.packageStageComment.findMany({ where: { authorId: ctx.userId, createdAt: ctx.window }, ...at }),
    prisma.reviewComment.findMany({ where: { authorId: ctx.userId, createdAt: ctx.window }, ...at }),
    prisma.packageApprovalSignoff.findMany({ where: { userId: ctx.userId, createdAt: ctx.window }, ...at }),
    prisma.hubChatMessage.findMany({ where: { authorId: ctx.userId, createdAt: ctx.window }, ...at })
  ]);
  return busiestFrom(lists.flat().map((row) => row.createdAt));
}

const HALLOWEEN_LABELS: Record<HalloweenKind, CatchLabel> = {
  candy: { one: "candy", many: "candy" },
  pumpkins: { one: "pumpkin", many: "pumpkins" }
};
const CHRISTMAS_LABELS: Record<ChristmasKind, CatchLabel> = {
  gifts: { one: "gift", many: "gifts" },
  gingerbread: { one: "gingerbread man", many: "gingerbread men" },
  cocoa: { one: "cocoa", many: "cocoa" },
  stars: { one: "shooting star", many: "shooting stars" }
};
const HARVEST_LABELS: Record<HarvestKind, CatchLabel> = {
  leaves: { one: "leaf", many: "leaves" },
  goldenLeaves: { one: "golden leaf", many: "golden leaves" },
  pies: { one: "pie", many: "pies" },
  wishbones: { one: "wishbone", many: "wishbones" },
  giantTurkeys: { one: "giant turkey", many: "giant turkeys" },
  pardons: { one: "pardon", many: "pardons" }
};

type BoardLike<E> = { rows: readonly (E & { userId: string; total: number; rank: number })[]; disqualified: readonly (E & { userId: string; total: number })[] };

function holidayFrom<E>(
  season: WrappedHoliday["season"],
  board: BoardLike<E>,
  userId: string,
  detail: (entry: E) => string,
  live: boolean
): WrappedHoliday | null {
  const ranked = board.rows.find((row) => row.userId === userId);
  const flagged = ranked ? null : board.disqualified.find((row) => row.userId === userId);
  const entry = ranked ?? flagged;
  if (!entry || entry.total <= 0) return null;
  return { season, rank: ranked?.rank ?? null, players: board.rows.length, points: entry.total, detail: detail(entry), live };
}

/** A date inside `year`'s season, so each board loads 2026's scores even if Wrapped is opened in January. */
function seasonDate(year: number, month: number, day: number) {
  return new Date(Date.UTC(year, month - 1, day, 20));
}

async function loadSeason<K extends string>(game: SeasonGame<K>, at: Date, ctx: Ctx, labels: Record<K, CatchLabel>, live: boolean) {
  const board = await loadSeasonBoard(game, at);
  return holidayFrom(game.season, board, ctx.userId, (entry) => catchDetail(entry as Record<K, number>, labels), live);
}

async function loadHolidays(ctx: Ctx): Promise<WrappedHoliday[]> {
  const year = ctx.semester.academicYearStart;
  const contests = await getHolidayContests();
  const results = await Promise.all([
    safeSection("holidays.halloween", ctx.userId, null, () =>
      loadSeason(HALLOWEEN_GAME, seasonDate(year, 10, 31), ctx, HALLOWEEN_LABELS, acceptsHalloweenCatches(ctx.now))
    ),
    safeSection("holidays.thanksgiving", ctx.userId, null, async () =>
      holidayFrom(
        "thanksgiving",
        await loadHarvestBoard(seasonDate(year, 11, 26)),
        ctx.userId,
        (entry) => catchDetail<HarvestKind>(entry, HARVEST_LABELS),
        isContestOpen(ctx.now, contests.thanksgiving)
      )
    ),
    safeSection("holidays.christmas", ctx.userId, null, () =>
      loadSeason(
        CHRISTMAS_GAME,
        seasonDate(year, 12, 15),
        ctx,
        CHRISTMAS_LABELS,
        // The contest closes before launch, but the board keeps counting while catches are accepted.
        isChristmasContestOpen(ctx.now, contests.christmas) || acceptsChristmasCatches(ctx.now)
      )
    )
  ]);
  return results.filter((holiday): holiday is WrappedHoliday => holiday !== null);
}

async function loadExec(ctx: Ctx, users: readonly UserRow[]): Promise<NonNullable<WrappedStats["exec"]>> {
  const s1Rows = { cycleNumber: S1_CYCLES };
  const [nonGradable, packagesMade, packagesAired, graded, potcCrowned, showsPublished] = await Promise.all([
    loadNonGradableEmails(),
    prisma.packageProgressRow.count({ where: s1Rows }),
    prisma.packageProgressRow.count({ where: { ...s1Rows, queuedForAirAt: { not: null }, queuedForShowDate: { lte: ctx.todayKey } } }),
    prisma.packageFinalCutScore.groupBy({ by: ["rowId"], where: { graderUserId: ctx.userId, row: s1Rows } }),
    prisma.packageProgressRow.count({ where: { ...s1Rows, packageOfCycleAt: { not: null } } }),
    prisma.showPublication.count({
      where: { videoId: { not: null }, showDate: { gte: ctx.semester.start.toISOString().slice(0, 10), lte: ctx.todayKey } }
    })
  ]);
  return {
    members: users.filter((user) => !isExcludedFromGrading(user, nonGradable)).length,
    packagesMade,
    packagesAired,
    finalCutsGraded: graded.length,
    potcCrowned,
    showsPublished
  };
}

/** The current school year's semester 1, whatever semester `now` is in. */
export function semesterOneOf(now: Date, policy: Awaited<ReturnType<typeof getClassPolicy>>) {
  const current = semesterForDate(now, policy);
  return current.term === 1 ? current : semesterBounds(current.academicYearStart, 1, policy);
}

export async function loadWrappedStats(userId: string, track: WrappedTrack, now = new Date()): Promise<WrappedStats> {
  const policy = await getClassPolicy().catch(() => DEFAULT_CLASS_POLICY);
  const semester = semesterOneOf(now, policy);
  const ctx: Ctx = {
    userId,
    now,
    semester,
    window: { gte: semester.start, lte: new Date(Math.min(semester.end.getTime(), now.getTime())) },
    todayKey: pacificDateKey(now)
  };
  const empty = EMPTY;

  // Wave 1 (≤4 connections): users for name matching, packages, uploads.
  const [users, packageStats, uploads] = await Promise.all([
    safeSection<UserRow[]>("users", userId, [], () => prisma.user.findMany({ select: { id: true, name: true, nickname: true, email: true } })),
    safeSection("packages", userId, { packages: empty.packages, packageOfCycle: empty.packageOfCycle }, () => loadPackages(ctx)),
    safeSection("uploads", userId, empty.uploads, () => loadUploads(ctx))
  ]);
  // Wave 2 (4).
  const feedbackReceived = await safeSection("feedbackReceived", userId, empty.feedbackReceived, () => loadFeedbackReceived(ctx));
  // Wave 3 (≤6).
  const [notesGiven, livestreams] = await Promise.all([
    safeSection("notesGiven", userId, empty.notesGiven, () => loadNotesGiven(ctx)),
    safeSection("livestreams", userId, { ...empty.livestreams, requiredHours: livestreamRequiredHours(policy) }, () =>
      loadLivestreams(ctx, livestreamRequiredHours(policy))
    )
  ]);
  // Wave 4 (≤5).
  const [shows, holidays] = await Promise.all([
    safeSection("shows", userId, empty.shows, () => loadShows(ctx, users)),
    safeSection("holidays", userId, empty.holidays, () => loadHolidays(ctx))
  ]);
  // Wave 5 (6), wave 6 (6, execs only).
  const busiest = await safeSection("busiest", userId, empty.busiest, () => loadBusiest(ctx));
  const exec = track === "exec" ? await safeSection("exec", userId, EMPTY_EXEC, () => loadExec(ctx, users)) : null;

  return { ...packageStats, uploads, feedbackReceived, notesGiven, shows, livestreams, busiest, holidays, exec };
}
