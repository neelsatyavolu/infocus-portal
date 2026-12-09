import { christmasContestFrom, type ChristmasContest } from "@/src/lib/christmas-board";
import { DEFAULT_EVENTS_POLICY, type EventsPolicy } from "@/src/lib/policy/events-policy";
import { harvestContestFrom, type HarvestContest } from "@/src/lib/thanksgiving-board";

export type HolidayContests = { thanksgiving: HarvestContest; christmas: ChristmasContest };

const built = new WeakMap<EventsPolicy["contests"], HolidayContests>();

/**
 * The Thanksgiving and Christmas contests as set in Admin (events policy, contests). Built once
 * per policy object, so client components get the same objects on every render.
 * Server: holidayContests((await getClassPolicy()).events.contests). Client: useHolidayContests().
 */
export function holidayContests(contests: EventsPolicy["contests"] = DEFAULT_EVENTS_POLICY.contests): HolidayContests {
  const cached = built.get(contests);
  if (cached) return cached;
  const value = { thanksgiving: harvestContestFrom(contests.thanksgiving), christmas: christmasContestFrom(contests.christmas) };
  built.set(contests, value);
  return value;
}
