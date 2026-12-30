import { z } from "zod";
import { cycleCountsSchema, type CycleCounts } from "@/src/lib/cycle-counts";
import { semesterGradesSchema, type SemesterGrades } from "@/src/lib/semester-grades";
import { FIRST_SHOW_DATE } from "@/src/lib/school-schedule";
import { slackInviteUrlSchema } from "@/src/lib/slack-invite";
import { DEFAULT_EVENTS_POLICY, eventsPolicySchema } from "@/src/lib/policy/events-policy";
import { DEFAULT_GRADING_POLICY, gradingPolicySchema } from "@/src/lib/policy/grading-policy";
import { DEFAULT_MEETING_POLICY, meetingPolicySchema } from "@/src/lib/policy/meeting-policy";
import { normalizeShowRolesConfig } from "@/src/show-roles/lib/constants";

/**
 * Program configuration that execs and the adviser edit in Admin → Configuration.
 * Stored as JSON on ProgramSetting.config. Every field has a default equal to what the
 * Portal did before the setting existed, so an empty config changes nothing.
 */
const dateKey = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const schoolYearSchema = z
  .object({
    /** First day of school. */
    firstDay: dateKey,
    /** Last day of school. */
    lastDay: dateKey,
    /** First broadcast show. Earlier Wednesdays and Fridays are not show days. */
    firstShowDate: dateKey,
    /** First show of second semester. Earlier Wednesdays and Fridays in second semester are not show days. */
    secondSemesterFirstShowDate: dateKey.optional(),
    /**
     * Last day students can turn in work in first semester (closes 11:59:59 PM Pacific); turn-in
     * reopens at the S2 first show. Null = cleared on purpose (no cutoff).
     */
    firstSemesterLastWorkDay: dateKey.nullable().optional(),
    /** Last day students can turn in work in second semester (closes 11:59:59 PM Pacific). Null = no cutoff. */
    secondSemesterLastWorkDay: dateKey.nullable().optional(),
    /**
     * First day participation is graded. Unset: the first Tuesday or Thursday class after the first
     * week of school (2026–27: Aug 18).
     */
    firstParticipationDate: dateKey.optional(),
    /** Last day of semester 1 (livestream credit, portfolios). Unset: the end of December finals week. */
    semesterOneEnd: dateKey.optional(),
    /** First day of semester 2. Unset: the first class after winter break. */
    semesterTwoStart: dateKey.optional(),
    /** "feed" when the Portal read the year from Paly's calendar and nobody has confirmed it yet. */
    source: z.enum(["manual", "feed"]).default("manual")
  })
  .refine((year) => year.firstDay <= year.firstShowDate && year.firstShowDate <= year.lastDay, {
    message: "The first show must fall between the first and last day of school."
  })
  .refine(
    (year) =>
      !year.secondSemesterFirstShowDate ||
      (year.firstShowDate < year.secondSemesterFirstShowDate && year.secondSemesterFirstShowDate <= year.lastDay),
    { message: "The second semester's first show must fall after the first show and by the last day of school." }
  )
  .refine(
    (year) =>
      !year.firstSemesterLastWorkDay ||
      (year.firstDay <= year.firstSemesterLastWorkDay &&
        (!year.secondSemesterFirstShowDate || year.firstSemesterLastWorkDay < year.secondSemesterFirstShowDate)),
    { message: "The first semester's last turn-in day must fall after the first day of school and before the S2 first show." }
  )
  .refine(
    (year) =>
      !year.secondSemesterLastWorkDay ||
      ((!year.secondSemesterFirstShowDate || year.secondSemesterFirstShowDate <= year.secondSemesterLastWorkDay) &&
        year.secondSemesterLastWorkDay <= year.lastDay),
    { message: "The second semester's last turn-in day must fall between the S2 first show and the last day of school." }
  );

export type SchoolYear = z.infer<typeof schoolYearSchema>;

export const DEFAULT_SCHOOL_YEARS: readonly SchoolYear[] = [
  {
    firstDay: "2026-08-13",
    lastDay: "2027-06-03",
    firstShowDate: FIRST_SHOW_DATE,
    secondSemesterFirstShowDate: "2027-01-08",
    firstSemesterLastWorkDay: "2026-12-13",
    source: "manual"
  }
];

const calendarSyncSchema = z.object({
  /** ISO time of the last run. */
  at: z.string(),
  ok: z.boolean(),
  /** Finals days Paly's calendar listed on that run. */
  finalsDates: z.array(dateKey),
  /** Why the run failed, in plain words. Empty when it worked. */
  message: z.string()
});

export type CalendarSyncStatus = z.infer<typeof calendarSyncSchema>;

/** InFocus's class period on Paly's bell schedule. */
export const DEFAULT_CLASS_PERIOD = 1;
export const MIN_CLASS_PERIOD = 0;
export const MAX_CLASS_PERIOD = 8;

const classBreakSchema = z.object({
  /** The class period's final. InFocus does not meet after it until `resume`. */
  final: dateKey,
  /** First class after the break. Null when Paly's calendar doesn't list one yet. */
  resume: dateKey.nullable()
});

export type ClassBreak = z.infer<typeof classBreakSchema>;

/** A part of the config that falls back to its default on its own, so one bad value can't reset the rest. */
function lenient<T>(schema: z.ZodType<T>, fallback: T) {
  // optional(): without it a config saved before this setting existed would be rejected whole.
  return z.unknown().optional().transform((value): T => {
    const parsed = schema.safeParse(value ?? undefined);
    return parsed.success ? parsed.data : fallback;
  });
}

export const programConfigSchema = z.object({
  schoolYears: z.array(schoolYearSchema).min(1).max(12).default([...DEFAULT_SCHOOL_YEARS]),
  calendarSync: calendarSyncSchema.nullable().default(null),
  /** The Show's crew roles and backup count (Edit roles on The Show). Unreadable values fall back to the defaults. */
  showRoles: z.unknown().optional().transform(normalizeShowRolesConfig),
  /** Execs paused the story-ideas lookup on /ideas: the job skips new sets until resumed. */
  ideasPaused: z.boolean().default(false),
  /** Admin → Skip Stage 2 (super admin): packages go from Stage 1 straight to the executives. */
  skipAdviserReview: z.boolean().default(false),
  /** InFocus's period on Paly's bell schedule. Class times, no-class days and breaks are read for it. */
  classPeriod: z.number().int().min(MIN_CLASS_PERIOD).max(MAX_CLASS_PERIOD).default(DEFAULT_CLASS_PERIOD),
  /** Each final of `classPeriod` and the first class after it, written by the daily calendar sync. */
  classBreaks: z.array(classBreakSchema).max(40).default([]),
  /** Class Slack invite link (Admin → People), shown as Join Slack on /announcements. Null = no button. */
  slackInviteUrl: lenient<string | null>(slackInviteUrlSchema.nullable(), null),
  /** Grading rules (Admin → Class rules). Unreadable values fall back to the 2026–27 rules. */
  grading: lenient(gradingPolicySchema, DEFAULT_GRADING_POLICY),
  /** The repeating Producer Meeting's days and time. */
  meetings: lenient(meetingPolicySchema, DEFAULT_MEETING_POLICY),
  /** Spirit Week, holiday contests and interview days. */
  events: lenient(eventsPolicySchema, DEFAULT_EVENTS_POLICY),
  /**
   * Package cycles in each semester (Admin → Package Cycles). Null until first saved: then the
   * counts come from the old single number (src/server/program-settings.ts).
   */
  cycleCounts: lenient<CycleCounts | null>(cycleCountsSchema.nullable(), null),
  /**
   * ISO time semester 1 was reset (Admin → Danger zone). Semester 2's cycles are on from then;
   * resetting semester 2 clears it, so the next year starts on semester 1 again.
   */
  semesterOneResetAt: lenient<string | null>(z.string().nullable(), null),
  /** A semester's finalized or reset grades (src/lib/semester-grades.ts). */
  semesterGrades: lenient<SemesterGrades | null>(semesterGradesSchema.nullable(), null)
});

export type ProgramConfig = z.infer<typeof programConfigSchema>;

/** A year saved before the second-semester first show existed takes the default year's date. */
function withDefaultSecondSemester(year: SchoolYear): SchoolYear {
  if (year.secondSemesterFirstShowDate) return year;
  const fallback = DEFAULT_SCHOOL_YEARS.find((entry) => entry.firstDay === year.firstDay)?.secondSemesterFirstShowDate;
  return fallback ? { ...year, secondSemesterFirstShowDate: fallback } : year;
}

/** A year saved before the turn-in cutoff existed takes the default year's first-semester cutoff (null stays cleared). */
function withDefaultLastWorkDay(year: SchoolYear): SchoolYear {
  if (year.firstSemesterLastWorkDay !== undefined) return year;
  const fallback = DEFAULT_SCHOOL_YEARS.find((entry) => entry.firstDay === year.firstDay)?.firstSemesterLastWorkDay;
  return fallback ? { ...year, firstSemesterLastWorkDay: fallback } : year;
}

/** Stored JSON → config. Anything unreadable falls back to the defaults instead of breaking a page. */
export function parseProgramConfig(value: unknown): ProgramConfig {
  const parsed = programConfigSchema.safeParse(value ?? {});
  const config = parsed.success ? parsed.data : programConfigSchema.parse({});
  return { ...config, schoolYears: config.schoolYears.map((year) => withDefaultLastWorkDay(withDefaultSecondSemester(year))) };
}

/** Oldest first. Throws BAD_REQUEST when two years overlap. */
export function orderSchoolYears(years: readonly SchoolYear[]): SchoolYear[] {
  const ordered = [...years].sort((a, b) => a.firstDay.localeCompare(b.firstDay));
  for (let index = 1; index < ordered.length; index += 1) {
    if (ordered[index].firstDay <= ordered[index - 1].lastDay) {
      throw new Error("BAD_REQUEST");
    }
  }
  return ordered;
}
