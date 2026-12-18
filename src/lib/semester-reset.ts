/** Admin → Danger zone → Reset a semester: what the dialog lets you pick. Client-safe. */

export const SEMESTER_RESET_CATEGORIES = ["packages", "videos", "grades", "extensions", "notes", "cycles", "livestreams", "participation"] as const;

export type SemesterResetCategory = (typeof SEMESTER_RESET_CATEGORIES)[number];

export const SEMESTER_RESET_CATEGORY_INFO: Record<SemesterResetCategory, { label: string; detail: string }> = {
  packages: {
    label: "Packages",
    detail:
      "Packages without a Final Cut, with their rosters, comments, approvals, proofs of contact and chats. Packages with a Final Cut stay on the Publishing Queue (as Earlier semester) and lose only their stage work."
  },
  videos: {
    label: "A-roll/B-roll and Initial Cuts",
    detail:
      "Every upload in the semester's cycle folders on InFocus Drive goes to Recently deleted and leaves Drive after 7 days. Final Cuts always stay."
  },
  grades: {
    label: "Grades",
    detail: "Package grades and grade history. Each student's final grade is saved for 14 days either way."
  },
  extensions: {
    label: "Extension requests",
    detail: "Every extension request of the semester."
  },
  notes: {
    label: "Cycle notes",
    detail: "Producer notes on a member for one cycle. General notes always stay."
  },
  cycles: {
    label: "Cycle dates and focus",
    detail: "Each cycle's focus and stage dates, and the class board's cycle."
  },
  livestreams: {
    label: "Livestreams",
    detail:
      "The semester's past livestreams with their crews, sign-ups and hours, and livestream scores typed in the Grade Editor. Upcoming livestreams stay."
  },
  participation: {
    label: "Participation",
    detail: "Participation points for the semester's days, and participation grade requests for them."
  }
};

/**
 * Deleting a package deletes its stage links and its extension requests, so its clips would be left
 * on Drive with nothing pointing at them: picking packages picks videos and extension requests.
 */
export const SEMESTER_RESET_IMPLIES: Partial<Record<SemesterResetCategory, readonly SemesterResetCategory[]>> = {
  packages: ["videos", "extensions"]
};

/** The picked categories plus the ones they imply, in display order. */
export function withImpliedSemesterCategories(picked: readonly SemesterResetCategory[]): SemesterResetCategory[] {
  const all = new Set(picked);
  for (const category of picked) {
    for (const implied of SEMESTER_RESET_IMPLIES[category] ?? []) all.add(implied);
  }
  return SEMESTER_RESET_CATEGORIES.filter((category) => all.has(category));
}

/** The category that forces `category` on, when it is picked. */
export function semesterCategoryImpliedBy(
  category: SemesterResetCategory,
  picked: ReadonlySet<SemesterResetCategory>
): SemesterResetCategory | null {
  return (
    SEMESTER_RESET_CATEGORIES.find(
      (other) => picked.has(other) && (SEMESTER_RESET_IMPLIES[other] ?? []).includes(category)
    ) ?? null
  );
}
