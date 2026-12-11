/**
 * The guided School year setup: the same settings as the full page, split into short steps of
 * one to three boxes, each with a plain explanation. Steps are grouped into chapters for the
 * step list, and any step can be opened directly.
 */

export type SchoolYearStepKey =
  | "package-cycles"
  | "class-period"
  | "school-years"
  | "days-off"
  | "grade-weights"
  | "packages"
  | "livestream"
  | "meeting"
  | "spirit-week"
  | "events";

export type SchoolYearStep = {
  key: SchoolYearStepKey;
  chapter: string;
  title: string;
  intro: string;
  /** Section links (#configuration, #class-rules, …) that open this step. */
  anchors: readonly string[];
};

export const SCHOOL_YEAR_STEPS: readonly SchoolYearStep[] = [
  {
    key: "package-cycles",
    chapter: "Cycles",
    title: "Package Cycles",
    intro:
      "Start here. A Package Cycle is one round of packages, from pitch to final cut. Set how many run each semester: the progress sheet, the cycle tabs and the packages grade all count from this number. The Class Board cycle picks which cycle's packages the Class Board shows. Leave it on Current cycle unless you need to hold one up. Skip Stage 2 is for the super admin and usually stays off.",
    anchors: ["package-cycles"]
  },
  {
    key: "class-period",
    chapter: "Calendar",
    title: "Class period and Paly's calendar",
    intro:
      "The Portal reads Paly's bell schedule once a day to find finals weeks and new school years. Check that the class period is the one InFocus meets in and that the last check worked. Sync now checks again right away.",
    anchors: ["configuration"]
  },
  {
    key: "school-years",
    chapter: "Calendar",
    title: "School years",
    intro:
      "Each school year sets when shows and PA run. Fill in the first day, the first show of each semester and the last day of school. Add a last turn-in day for a semester only if uploads should close after it. The grading dates under each year fill in on their own; set one only if it's wrong. Press Save school years when you're done.",
    anchors: []
  },
  {
    key: "days-off",
    chapter: "Calendar",
    title: "Days off and special days",
    intro:
      "Add each no-school day. A day you add here always wins over the automatic calendar, so this is also where to air a show in a finals week or on another weekday. Each day saves as soon as you add it.",
    anchors: []
  },
  {
    key: "grade-weights",
    chapter: "Grading",
    title: "Grade weights and daily points",
    intro:
      "How a final grade is built. The three category weights must add up to 100%. Participation points are what a student earns on a PA day and on a class day. Each box in Grading saves on its own and applies to everyone right away. Every value starts at the 2026–27 rule, and each box can go back to it.",
    anchors: ["class-rules"]
  },
  {
    key: "packages",
    chapter: "Grading",
    title: "Packages and late work",
    intro:
      "What a final cut and each stage check-in are worth, how many packages each role owes, and what happens when a final cut comes in late or a student asks for an extension.",
    anchors: []
  },
  {
    key: "livestream",
    chapter: "Grading",
    title: "Livestream and portfolio",
    intro:
      "Livestream hours count toward the packages grade once a semester. The portfolio is graded once a semester, at the end.",
    anchors: []
  },
  {
    key: "meeting",
    chapter: "Meetings and events",
    title: "Producer Meeting",
    intro:
      "The weekly Producer Meeting. Saving moves upcoming meetings and the Google Calendar series to the new schedule. Meetings someone moved by hand stay where they are.",
    anchors: []
  },
  {
    key: "spirit-week",
    chapter: "Meetings and events",
    title: "Spirit Week",
    intro:
      "Each day's dress-up theme and its film crews. This can wait until Spirit Week is on the school calendar.",
    anchors: []
  },
  {
    key: "events",
    chapter: "Meetings and events",
    title: "Interview days and holiday contests",
    intro:
      "Interview days are the slots a new producer application round starts with. Holiday contests are the Thanksgiving and Christmas leaderboards. Both can wait until you need them.",
    anchors: []
  }
];

export const SCHOOL_YEAR_STEP_COUNT = SCHOOL_YEAR_STEPS.length;

/** The step a section link (#configuration, #class-rules, …) opens, or null when none holds it. */
export function stepIndexForSection(id: string): number | null {
  const anchor = id.replace(/^#/, "");
  const index = SCHOOL_YEAR_STEPS.findIndex((step) => step.anchors.includes(anchor));
  return index === -1 ? null : index;
}

/** A remembered step number, kept in range (the list can shrink between visits). */
export function clampStepIndex(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(Math.max(Math.trunc(value), 0), SCHOOL_YEAR_STEP_COUNT - 1);
}

/** Chapters in order, each with its steps' indexes, for the step list. */
export function schoolYearChapters(): { chapter: string; steps: number[] }[] {
  const chapters: { chapter: string; steps: number[] }[] = [];
  SCHOOL_YEAR_STEPS.forEach((step, index) => {
    const last = chapters.at(-1);
    if (last && last.chapter === step.chapter) {
      chapters[chapters.length - 1] = { ...last, steps: [...last.steps, index] };
    } else {
      chapters.push({ chapter: step.chapter, steps: [index] });
    }
  });
  return chapters;
}
