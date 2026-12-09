import {
  DEFAULT_CLASS_PERIOD,
  DEFAULT_SCHOOL_YEARS,
  type ClassBreak,
  type SchoolYear
} from "@/src/lib/program-config";
import { DEFAULT_EVENTS_POLICY, type EventsPolicy } from "@/src/lib/policy/events-policy";
import { DEFAULT_GRADING_POLICY, type GradingPolicy } from "@/src/lib/policy/grading-policy";
import { DEFAULT_MEETING_POLICY, type MeetingPolicy } from "@/src/lib/policy/meeting-policy";

/** The editable class setup, as passed to pure helpers and client components. */
export type ClassPolicy = {
  grading: GradingPolicy;
  meetings: MeetingPolicy;
  events: EventsPolicy;
  schoolYears: readonly SchoolYear[];
  classPeriod: number;
  classBreaks: readonly ClassBreak[];
};

/** The 2026–27 setup. Helpers default to it, so a caller that passes nothing behaves as before. */
export const DEFAULT_CLASS_POLICY: ClassPolicy = {
  grading: DEFAULT_GRADING_POLICY,
  meetings: DEFAULT_MEETING_POLICY,
  events: DEFAULT_EVENTS_POLICY,
  schoolYears: DEFAULT_SCHOOL_YEARS,
  classPeriod: DEFAULT_CLASS_PERIOD,
  classBreaks: []
};
