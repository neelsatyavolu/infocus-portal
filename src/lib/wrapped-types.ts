/**
 * InFocus Wrapped: one member's semester recap. `src/server/wrapped.ts` builds it; the story player
 * (`components/wrapped/`) turns it into slides and skips any slide whose numbers are zero.
 */

/** Which slide set a member gets. Execs: EP, adviser, super admin. Producers: associate producers. */
export type WrappedTrack = "reporter" | "producer" | "exec";

export type WrappedHolidaySeason = "halloween" | "thanksgiving" | "christmas";

export type WrappedHoliday = {
  season: WrappedHolidaySeason;
  /** 1-based place on the board, or null when they never played or were flagged off it. */
  rank: number | null;
  players: number;
  points: number;
  /** Short catch summary, e.g. "212 candy" or "88 pies, 3 golden leaves". */
  detail: string;
  /** The contest is still running (Christmas on launch day). */
  live: boolean;
};

export type WrappedPackage = { cycle: number; topic: string; aired: boolean };

export type WrappedStats = {
  /** Their own packages this semester (Package Cycle membership). */
  packages: { count: number; aired: number; items: WrappedPackage[] };
  /** Media they uploaded this semester. `mostVersions` is the item with the most versions. */
  uploads: { count: number; versions: number; mostVersions: { title: string; versions: number } | null };
  /** Notes other people left on their work, and @-mentions of them. */
  feedbackReceived: { count: number; topWord: string | null; mentions: number };
  /** Notes they left on other people's work, and stage reviews (producers and execs). */
  notesGiven: {
    count: number;
    topWord: string | null;
    stagesReviewed: number;
    groups: number;
    fastestApprovalMinutes: number | null;
  };
  /** Show crew assignments (matched by display name) and anchor slots. */
  shows: { crewed: number; topRole: string | null; anchored: number };
  livestreams: { hours: number; managed: number; isManager: boolean; requiredHours: number };
  /**
   * When they were most active, in Pacific time. `day` 0 = Monday. `byDay` holds 7 counts, Monday first.
   * `lateShare` is the share of their activity between 9 PM and 4 AM. Null with too little activity.
   */
  busiest: { day: number; hour: number; byDay: number[]; lateShare: number; total: number } | null;
  holidays: WrappedHoliday[];
  /** A Package of the Cycle they were on, if any. */
  packageOfCycle: { cycle: number; topic: string } | null;
  /** Class-wide numbers for execs; null for everyone else. */
  exec: {
    members: number;
    packagesMade: number;
    packagesAired: number;
    finalCutsGraded: number;
    potcCrowned: number;
    showsPublished: number;
  } | null;
};

export type WrappedArchetypeKey = "showrunner" | "critic" | "editor" | "anchor" | "closer" | "storyteller" | "newcomer";

/** `reasons`: up to two short, personal "because" lines shown under the type. */
export type WrappedArchetype = { key: WrappedArchetypeKey; name: string; line: string; reasons: string[] };

export type WrappedData = WrappedStats & {
  track: WrappedTrack;
  firstName: string;
  /** e.g. "Semester 1" */
  semesterLabel: string;
  /** e.g. "Aug 13 – Dec 18, 2026" */
  rangeLabel: string;
  /** When the numbers were taken, e.g. "Dec 15" (everyone's Wrapped is the same snapshot). */
  asOfLabel: string;
  archetype: WrappedArchetype;
};
