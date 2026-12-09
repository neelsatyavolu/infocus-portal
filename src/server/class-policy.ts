import { cache } from "react";
import type { ClassPolicy } from "@/src/lib/class-policy";
import { getProgramConfig } from "@/src/server/program-settings";

/**
 * Everything the class runs on that execs can change in Admin: grading rules, the producer
 * meeting, events, school years and the class period. Server code loads it once per request and
 * passes it to the pure helpers in src/lib (they take it as a last argument that defaults to the
 * 2026–27 values). Client components read it with useClassPolicy().
 */
export const getClassPolicy = cache(async function getClassPolicy(): Promise<ClassPolicy> {
  const config = await getProgramConfig();
  return {
    grading: config.grading,
    meetings: config.meetings,
    events: config.events,
    schoolYears: config.schoolYears,
    classPeriod: config.classPeriod,
    classBreaks: config.classBreaks
  };
});
