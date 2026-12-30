import { z } from "zod";

/**
 * The repeating InFocus Producer Meeting. Defaults are the 2026–27 schedule (Sunday, Monday and
 * Wednesday at 9:15 PM Pacific, one hour). After saving a change, call applyMeetingPolicyChange
 * (src/server/meetings-policy-change.ts) so upcoming meetings and Google Calendar follow it.
 */
export const meetingPolicySchema = z
  .object({
    /** Days of the week the meeting happens. 0 = Sunday, 1 = Monday … 6 = Saturday. */
    weekdays: z.array(z.number().int().min(0).max(6)).min(1).max(7).default([0, 1, 3]),
    /** Start time in 24-hour "HH:MM", Pacific time (for example "21:15" is 9:15 PM). */
    time: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
      .default("21:15"),
    /** How long each meeting is planned to last, in minutes. */
    durationMinutes: z.number().int().min(15).max(240).default(60)
  })
  .prefault({});

export type MeetingPolicy = z.infer<typeof meetingPolicySchema>;

export const DEFAULT_MEETING_POLICY: MeetingPolicy = meetingPolicySchema.parse(undefined);

/** Same days (in any order), time and length. */
export function sameMeetingSchedule(a: MeetingPolicy, b: MeetingPolicy) {
  const days = (policy: MeetingPolicy) => [...new Set(policy.weekdays)].sort((x, y) => x - y).join(",");
  return days(a) === days(b) && a.time === b.time && a.durationMinutes === b.durationMinutes;
}
