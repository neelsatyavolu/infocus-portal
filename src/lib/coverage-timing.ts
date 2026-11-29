/**
 * When a Coverage Map group is worth a story: the months it is active (a team's season, a
 * club's competition season) and its dated moments (the fall play, Homecoming, AP exams).
 * Months are 0-based (0 = January), like Date#getMonth.
 */

export const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;
export type MonthName = (typeof MONTH_SHORT)[number];

export type CoverageMoment = { month: number; label: string };

export type CoverageTiming = {
  /** Months the group is newsworthy. Omitted: all year. */
  active?: readonly number[];
  moments?: readonly CoverageMoment[];
  /** A sports team: out of its months it is "off season", not just quiet. */
  team?: boolean;
};

const monthIndex = (name: MonthName) => MONTH_SHORT.indexOf(name);

/** "Nov" to "Feb" wraps through the new year. */
export function months(from: MonthName, to: MonthName): number[] {
  const start = monthIndex(from);
  const length = ((monthIndex(to) - start + 12) % 12) + 1;
  return Array.from({ length }, (_, step) => (start + step) % 12);
}

export function moment(month: MonthName, label: string): CoverageMoment {
  return { month: monthIndex(month), label };
}

export function isActive(timing: CoverageTiming, month: number) {
  return !timing.active || timing.active.includes(month);
}

/** Months from `month` forward to `target`, 0 to 11. */
function monthsAhead(month: number, target: number) {
  return (target - month + 12) % 12;
}

/** Moments this month and the next `within` months, soonest first. */
export function upcomingMoments(timing: CoverageTiming, month: number, within = 2): CoverageMoment[] {
  return [...(timing.moments ?? [])]
    .filter((entry) => monthsAhead(month, entry.month) <= within)
    .sort((a, b) => monthsAhead(month, a.month) - monthsAhead(month, b.month));
}

/**
 * How pressing a gap is now: 0 = happening now (a moment this month, or a team in season),
 * 1 = a moment in the next two months, 2 = active all year, 3 = quiet until later.
 */
export type CoverageUrgency = 0 | 1 | 2 | 3;

export type CoverageWhen = { urgency: CoverageUrgency; note: string | null };

export function coverageWhen(timing: CoverageTiming, month: number): CoverageWhen {
  const [next] = upcomingMoments(timing, month);
  if (next && next.month === month) return { urgency: 0, note: `Now: ${next.label}` };
  if (timing.active && isActive(timing, month)) {
    return { urgency: 0, note: next ? `${MONTH_SHORT[next.month]}: ${next.label}` : timing.team ? "In season now" : "Active now" };
  }
  if (next) return { urgency: 1, note: `${MONTH_SHORT[next.month]}: ${next.label}` };
  if (!timing.active) return { urgency: 2, note: null };
  const resumes = [...timing.active].sort((a, b) => monthsAhead(month, a) - monthsAhead(month, b))[0];
  return { urgency: 3, note: `${timing.team ? "Season starts" : "Picks up"} in ${MONTH_SHORT[resumes]}` };
}
