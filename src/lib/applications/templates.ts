import { defaultConfig, type ApplicationConfig, type ApplicationKind } from "@/src/lib/applications/config";
import { pacificInputToIso, toPacificInput } from "@/src/lib/applications/format";
import { interviewSlotsFromDays } from "@/src/lib/applications/interviews";
import { MANAGER_INTRO } from "@/src/lib/applications/manager-template";
import { DEFAULT_EVENTS_POLICY, type EventsPolicy } from "@/src/lib/policy/events-policy";

/**
 * What "New round" starts from, so the same two applications can be reused every year: titles,
 * deadlines and interview dates come from the date the round is made, never from a fixed year.
 * Everything here is a starting point; execs change it in Settings.
 */

export type RoundTemplate = {
  title: string;
  positionLabel: string;
  intro: string;
  dueAt: Date;
  config: ApplicationConfig;
};

export const ROUND_TEMPLATES: { kind: ApplicationKind; label: string; description: string }[] = [
  { kind: "producer", label: "Producer application", description: "Executive Producer, with Associate Producer for anyone not picked. Facts, short answers, a video and a rough-cut review." },
  { kind: "manager", label: "Manager application", description: "Social Media, Livestream, Equipment and Website managers for the next semester. Applicants read the positions and pick a 1st and 2nd choice." }
];

const PRODUCER_INTRO = [
  "Anyone who applies is applying for Executive Producer. If you aren't selected as an Executive Producer, we'll automatically consider you for Associate Producer.",
  "Executive Producer (about 10 extra hours a week): You'll be part of a two-person team that makes every decision about the class except final grades. You'll plan class activities, recruit managers, and run InFocus's operations, production and output.",
  "Associate Producer (about 5–8 extra hours a week): This is mainly a mentorship role. You'll help growing, passionate InFocus members become better journalists.",
  "Interviews are held during class after applications close."
].join("\n\n");

/** Applications must stay open at least this long after a round is made. */
const MIN_OPEN_DAYS = 7;

/** The calendar year the current school year started in (August through July). */
export function schoolYearStart(now: Date) {
  const [year, month] = toPacificInput(now.toISOString()).split("-").map(Number) as [number, number];
  return month >= 8 ? year : year - 1;
}

/** "2026–27" for the school year starting in 2026. */
export function schoolYearLabel(startYear: number) {
  return `${startYear}–${String((startYear + 1) % 100).padStart(2, "0")}`;
}

/** 11:59 PM Pacific on a date, as an instant. */
function endOfDayPacific(year: number, month: number, day: number) {
  const date = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return new Date(pacificInputToIso(`${date}T23:59`));
}

/** The deadline, or two weeks out when the usual date is too close (or already past). */
function atLeastOpen(due: Date, now: Date) {
  if (due.getTime() - now.getTime() >= MIN_OPEN_DAYS * 86_400_000) return due;
  // Count 14 Pacific calendar days (not 14 × 24 hours, which drifts a day across a DST change).
  const [year, month, day] = toPacificInput(now.toISOString()).slice(0, 10).split("-").map(Number) as [number, number, number];
  const later = new Date(Date.UTC(year, month - 1, day + 14));
  return endOfDayPacific(later.getUTCFullYear(), later.getUTCMonth() + 1, later.getUTCDate());
}

/**
 * Manager rounds pick the next semester: made between August and January it's Semester 2 of this
 * school year (due Jan 7); made February through July it's Semester 1 of next year (due Aug 25).
 */
export function managerSemester(now: Date) {
  const start = schoolYearStart(now);
  const month = Number(toPacificInput(now.toISOString()).slice(5, 7));
  const spring = month >= 2 && month <= 7;
  return spring
    ? { semester: 1, schoolYear: start + 1, due: endOfDayPacific(start + 1, 8, 25) }
    : { semester: 2, schoolYear: start, due: endOfDayPacific(start + 1, 1, 7) };
}

/**
 * `interviewDays` are the interview days set in Admin (events policy). A producer round starts
 * with their slots; a day from an earlier year than the round's is moved to the round's year.
 */
export function roundTemplate(
  kind: ApplicationKind,
  now = new Date(),
  interviewDays: EventsPolicy["interviewDays"] = DEFAULT_EVENTS_POLICY.interviewDays
): RoundTemplate {
  if (kind === "manager") {
    const { semester, schoolYear, due } = managerSemester(now);
    return {
      title: `${schoolYearLabel(schoolYear)} Semester ${semester} Manager Application`,
      positionLabel: "Manager",
      intro: MANAGER_INTRO,
      dueAt: atLeastOpen(due, now),
      config: defaultConfig("manager")
    };
  }
  // Producer applications pick next school year's leaders, due the end of February.
  const next = schoolYearStart(now) + 1;
  const config = defaultConfig("producer");
  const slots = interviewSlotsFromDays(interviewDays);
  return {
    title: `${schoolYearLabel(next)} Producer Application`,
    positionLabel: "Executive Producer",
    intro: PRODUCER_INTRO,
    dueAt: atLeastOpen(endOfDayPacific(next, 2, 28), now),
    config: {
      ...config,
      interviewSlots: slots.map((slot) => (Number(slot.date.slice(0, 4)) < next ? { ...slot, date: `${next}${slot.date.slice(4)}` } : slot))
    }
  };
}
