/** Admin → Danger zone → Reset all: the end-of-year wipe. Client-safe (labels, keys, confirm text). */

export const FULL_RESET_CONFIRM = "RESET ALL";

export const FULL_RESET_CATEGORIES = [
  "members",
  "packages",
  "grades",
  "shows",
  "announcements",
  "meetings",
  "activity",
  "applications",
  "equipmentHistory"
] as const;

export type FullResetCategory = (typeof FULL_RESET_CATEGORIES)[number];

export const FULL_RESET_CATEGORY_INFO: Record<FullResetCategory, { label: string; detail: string }> = {
  members: {
    label: "Member accounts",
    detail:
      "Every account except executive producers, super admins and advisers, with associate producer roles, the sign-up allowlist and access requests."
  },
  packages: {
    label: "Packages and videos",
    detail:
      "Every package that aired or never reached the queue, with rosters and stage work, and every cycle's focus and dates. Videos go to Recently deleted and leave InFocus Drive after 7 days."
  },
  grades: {
    label: "Grades and notes",
    detail: "Package grades and history, participation, portfolios, extensions, grade notes and every producer note."
  },
  shows: {
    label: "Shows",
    detail:
      "Show roles, anchors and requests, teleprompter scripts, the PA script, the master calendar, show uploads and edit jobs, and livestream events."
  },
  announcements: {
    label: "Announcements",
    detail: "Every announcement with its comments and likes, and every announcement submission."
  },
  meetings: {
    label: "Meetings and chats",
    detail: "Every meeting, every Hub chat, and meeting invites for anyone who isn't staff."
  },
  activity: {
    label: "Activity and games",
    detail: "Activity feeds, review audit logs, and seasonal game scores."
  },
  applications: {
    label: "Closed application rounds",
    detail: "Closed rounds with their applications, votes, rankings and notes. Draft and published rounds stay."
  },
  equipmentHistory: {
    label: "Equipment history",
    detail: "Returned checkouts and decided requests and reservations. Items out right now and pending requests stay."
  }
};

/** Deleting a member account deletes that member's grades and notes too: picking members picks grades. */
export const FULL_RESET_IMPLIES: Partial<Record<FullResetCategory, FullResetCategory>> = {
  members: "grades"
};

/** The picked categories plus the ones they imply. */
export function withImpliedCategories(picked: readonly FullResetCategory[]): FullResetCategory[] {
  const all = new Set(picked);
  for (const category of picked) {
    const implied = FULL_RESET_IMPLIES[category];
    if (implied) all.add(implied);
  }
  return FULL_RESET_CATEGORIES.filter((category) => all.has(category));
}

/** What the preview's count for each category counts. */
export const FULL_RESET_UNITS: Record<FullResetCategory, [one: string, many: string]> = {
  members: ["account", "accounts"],
  packages: ["package", "packages"],
  grades: ["grade or note", "grades and notes"],
  shows: ["show day", "show days"],
  announcements: ["announcement", "announcements"],
  meetings: ["meeting or chat", "meetings and chats"],
  activity: ["activity entry", "activity entries"],
  applications: ["closed round", "closed rounds"],
  equipmentHistory: ["record", "records"]
};

export type FullResetCounts = Record<FullResetCategory, number>;

export type FullResetPreview = {
  counts: FullResetCounts;
  /** Videos that go to Recently deleted with the packages. */
  videos: number;
  /** Unaired Publishing Queue packages that stay. */
  queueKept: number;
  /** Staff accounts that stay. */
  staffKept: number;
  /** Members who applied to an open round and keep their accounts for it. */
  applicantsKept: number;
  /** Set while a cycle's Final Cut is still ahead: Reset all waits for the year to end. */
  blockedReason: string | null;
};

/** What Reset all never touches, listed in the confirm dialog. */
export const FULL_RESET_KEPT = [
  "Executive producer, super admin and adviser accounts and roles",
  "Packages on the Publishing Queue that haven't aired, with their Final Cut, bylines and show date",
  "Draft and published application rounds, and the accounts of members who applied to them",
  "Equipment inventory, equipment students and items checked out right now",
  "YouTube and Google Calendar connections, program settings, the school calendar and the vault",
  "Workspaces and folders, the show editor setup, and story ideas"
] as const;
