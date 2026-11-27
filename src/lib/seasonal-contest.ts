/**
 * A leaderboard contest's clock, shared by Thanksgiving (src/lib/thanksgiving-board.ts) and
 * Christmas (src/lib/christmas-board.ts): the board is public, then blind for the last hour (only
 * the super admin sees the standings), closes, and the winner is revealed the next morning.
 */
export type ContestSchedule = {
  year: number;
  closesAt: Date;
  closesLabel: string;
  /** From here until the reveal, everyone but the super admin sees only their own points. */
  hiddenFrom: Date;
  hiddenLabel: string;
  revealAt: Date;
  revealLabel: string;
  prizeDays: number;
};

/**
 * open: the board is public. blind: the last hour, people see only their own points. closed:
 * locked in, waiting for the reveal (still blind). revealed: the winner is out, the board public again.
 */
export type ContestPhase = "open" | "blind" | "closed" | "revealed";

export function phaseOf(contest: ContestSchedule, now: Date): ContestPhase {
  const time = now.getTime();
  if (time >= contest.revealAt.getTime()) return "revealed";
  if (time > contest.closesAt.getTime()) return "closed";
  if (time >= contest.hiddenFrom.getTime()) return "blind";
  return "open";
}

/** The standings are dark (the last hour, then until the reveal). */
export function isDarkAt(contest: ContestSchedule, now: Date): boolean {
  const phase = phaseOf(contest, now);
  return phase === "blind" || phase === "closed";
}

/** Everyone sees the standings while the board is public; only the super admin while it's dark. */
export function seesBoardAt(contest: ContestSchedule, now: Date, role: string | null | undefined): boolean {
  return !isDarkAt(contest, now) || role === "SUPER_ADMIN";
}

/** The dark final hour before the close, when the top bar counts down. */
export function inFinalHourOf(contest: ContestSchedule, now: number): boolean {
  return now >= contest.hiddenFrom.getTime() && now <= contest.closesAt.getTime();
}
