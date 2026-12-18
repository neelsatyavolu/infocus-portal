/** Admin → Danger zone → Reset a semester: what the dialog lets you pick. Client-safe. */

export const SEMESTER_RESET_CATEGORIES = ["packages", "videos", "grades", "extensions", "notes", "cycles", "livestreams", "participation", "shows"] as const;

export type SemesterResetCategory = (typeof SEMESTER_RESET_CATEGORIES)[number];

export const SEMESTER_RESET_CATEGORY_INFO: Record<SemesterResetCategory, { label: string; detail: string }> = {
  packages: {
    label: "Packages",
    detail:
      "Every package except those with an unaired Final Cut, with their rosters, comments, approvals, proofs of contact and chats; aired packages leave the Publishing Queue. Packages with an unaired Final Cut stay on the Publishing Queue (as Earlier semester) and lose only their stage work."
  },
  videos: {
    label: "Videos",
    detail:
      "Everything in the semester's cycle folders on InFocus Drive goes to the Drive Recycle bin (emptied after 30 days), including files put there outside the Portal. Unaired Final Cuts stay; with Packages unchecked, every Final Cut stays."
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
  },
  shows: {
    label: "Shows",
    detail: "The semester's show recordings in Shows and edited shows in Package Storage/Shows go to the Drive Recycle bin (emptied after 30 days)."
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

/** "2026-12-04" for a date in the reset's range checks. */
export function dateKeyOf(date: Date) {
  return date.toISOString().slice(0, 10);
}

/**
 * The show date of a Drive `Shows/` item: from its name ("InFocus Show 10-28-2026 Center.mov",
 * "2026-10-23"), else the day it was last changed.
 */
export function showItemDateKey(name: string, mtime: string): string | null {
  const iso = name.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const us = name.match(/(\d{1,2})-(\d{1,2})-(\d{4})/);
  if (us) return `${us[3]}-${us[1].padStart(2, "0")}-${us[2].padStart(2, "0")}`;
  const modified = new Date(mtime);
  return Number.isNaN(modified.getTime()) ? null : dateKeyOf(modified);
}

/**
 * What to do with one Drive path under a cycle folder: keep it (a kept Final Cut folder), open it
 * (it holds one), or recycle it whole.
 */
export function cycleFolderAction(path: string, keepDirs: ReadonlySet<string>): "keep" | "open" | "recycle" {
  if (keepDirs.has(path)) return "keep";
  for (const dir of keepDirs) {
    if (dir.startsWith(`${path}/`)) return "open";
  }
  return "recycle";
}
