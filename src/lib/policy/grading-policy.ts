import { z } from "zod";

/** The most points a final cut can be set to be out of (bounds score inputs before the policy loads). */
export const FINAL_CUT_POINTS_LIMIT = 500;

/**
 * Grading rules execs can change in Admin → Class rules. Every default is the 2026–27 rule
 * (docs/class-rules-2026-27.md), so an empty config grades exactly as before.
 */
export const gradingPolicySchema = z
  .object({
    /** Share of the final grade for each category, in percent. Must add up to 100. */
    weights: z
      .object({
        packages: z.number().min(0).max(100).default(55),
        participation: z.number().min(0).max(100).default(35),
        portfolio: z.number().min(0).max(100).default(10)
      })
      .prefault({}),
    participation: z
      .object({
        /** Points for a PA day (Monday). */
        paPoints: z.number().int().min(0).max(100).default(10),
        /** Points for a class day (Tuesday, Thursday). */
        classPoints: z.number().int().min(0).max(100).default(20)
      })
      .prefault({}),
    packages: z
      .object({
        /** Points a final cut is graded out of. */
        finalCutPoints: z.number().int().min(1).max(FINAL_CUT_POINTS_LIMIT).default(50),
        /** Points for each on-time stage check-in. */
        checkInPoints: z.number().int().min(0).max(100).default(5),
        /** Packages an associate producer must make each semester. Reporters make one per cycle. */
        associateRequired: z
          .object({
            s1: z.number().int().min(0).max(8).default(2),
            s2: z.number().int().min(0).max(8).default(3)
          })
          .prefault({}),
        /** Percent of a final cut a second revision can earn at most. */
        revisionCapPercent: z.number().int().min(1).max(100).default(75),
        /** Exec approvals a package needs at the exec stage, and when marked controversial. */
        execSignoffs: z.number().int().min(1).max(10).default(2),
        controversialSignoffs: z.number().int().min(1).max(10).default(3)
      })
      .prefault({}),
    late: z
      .object({
        /** Producer approvals an extension request needs. */
        extensionApprovals: z.number().int().min(1).max(10).default(2),
        /** Percent taken off a package turned in after its deadline. */
        latePenaltyPercent: z.number().min(0).max(100).default(20),
        /** Percent taken off once it is more than `severeAfterDays` late. */
        severePenaltyPercent: z.number().min(0).max(100).default(30),
        severeAfterDays: z.number().int().min(1).max(60).default(14)
      })
      .prefault({}),
    livestream: z
      .object({
        /** Hours of livestream work a semester for full credit. */
        requiredHours: z.number().min(0.5).max(100).default(8),
        /** Points for each hour (full credit = requiredHours × pointsPerHour). */
        pointsPerHour: z.number().min(0).max(100).default(5),
        /** Default number of people a livestream can take. */
        capacity: z.number().int().min(1).max(50).default(4)
      })
      .prefault({}),
    /** Points the final portfolio is graded out of. */
    portfolioPoints: z.number().int().min(1).max(1000).default(100)
  })
  .refine(
    (policy) => Math.abs(policy.weights.packages + policy.weights.participation + policy.weights.portfolio - 100) < 0.01,
    { message: "Grade weights must add up to 100%." }
  );

export type GradingPolicy = z.infer<typeof gradingPolicySchema>;

export const DEFAULT_GRADING_POLICY: GradingPolicy = gradingPolicySchema.parse({});
