import { z } from "zod";

const dateKey = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
/** An exact moment, ISO 8601 with its UTC offset, e.g. "2026-11-05T23:59:59.999-08:00" (Pacific winter time). */
const instant = z.string().datetime({ offset: true });

/**
 * The Thanksgiving leaf-catching contest. Its year is the year of `closesAt`; in any other year
 * leaves still fall and count, but there is no leaderboard, prize or Slack post.
 */
const thanksgivingContestSchema = z
  .object({
    /** When the contest ends: whoever is first then wins. */
    closesAt: instant.default("2026-11-05T23:59:59.999-08:00"),
    /** From here until the reveal, everyone but the super admin sees only their own points. */
    hiddenFrom: instant.default("2026-11-05T23:00:00-08:00"),
    /** When the winner is announced on the Portal and in Slack (also when the prize is granted). */
    revealAt: instant.default("2026-11-06T08:00:00-08:00"),
    /** The package cycle whose group gets the prize extension. */
    prizeCycle: z.number().int().min(1).max(8).default(2),
    /** How many days the prize extension is. */
    prizeDays: z.number().int().min(1).max(14).default(2),
    /** Start of the window in which the secret double-points "harvest hour" falls (it starts on a whole minute and ends by `harvestHourTo`). */
    harvestHourFrom: instant.default("2026-11-05T16:00:00-08:00"),
    /** End of the harvest hour window. Must be at least one hour after `harvestHourFrom`. */
    harvestHourTo: instant.default("2026-11-05T20:00:00-08:00")
  })
  .prefault({});

/** The Christmas catching contest. Its year is the year of `closesAt`. */
const christmasContestSchema = z
  .object({
    /** First moment the leaderboard, its sidebar link and the popup show. */
    opensAt: instant.default("2026-11-28T00:00:00-08:00"),
    /** When the contest ends: whoever is first then wins. */
    closesAt: instant.default("2026-12-11T23:59:59.999-08:00"),
    /** From here until the reveal, everyone but the super admin sees only their own points. */
    hiddenFrom: instant.default("2026-12-11T23:00:00-08:00"),
    /** When the winner is announced on the Portal and in Slack (also when the prize is granted). */
    revealAt: instant.default("2026-12-12T08:00:00-08:00"),
    /** How many days the prize extension is. */
    prizeDays: z.number().int().min(1).max(14).default(1)
  })
  .prefault({});

/**
 * One-time events that change every year: Spirit Week, the holiday contests and the
 * application interview days. Defaults are 2026–27's, so nothing changes until execs edit them.
 */
export const eventsPolicySchema = z
  .object({
    spiritWeek: z
      .object({
        /** Each Spirit Week day (YYYY-MM-DD) and its dress-up theme, in order (Day 1 first). */
        days: z
          .array(z.object({ date: dateKey, theme: z.string().trim().min(1).max(80) }))
          .max(10)
          .default([
            { date: "2026-10-05", theme: "Class themes" },
            { date: "2026-10-06", theme: "Salad dressing" },
            { date: "2026-10-07", theme: "Green & white/Paly spirit" },
            { date: "2026-10-08", theme: "Generations" },
            { date: "2026-10-09", theme: "Class colors" }
          ]),
        /** Days with their own brunch filmers. On the other days lunch filmers also film brunch. */
        brunchFilmerDates: z.array(dateKey).max(10).default(["2026-10-05", "2026-10-09"]),
        /** The night rally day (it gets its own filmers), or null for none. */
        nightRallyDate: dateKey.nullable().default("2026-10-07")
      })
      .prefault({}),
    /**
     * Interview days a new producer application round starts with: each date (YYYY-MM-DD) and how
     * many interview slots it has. Each round can still change its own slots in its settings.
     */
    interviewDays: z
      .array(z.object({ date: dateKey, count: z.number().int().min(1).max(40) }))
      .max(60)
      .default([
        { date: "2027-03-04", count: 3 },
        { date: "2027-03-08", count: 1 },
        { date: "2027-03-09", count: 3 },
        { date: "2027-03-11", count: 3 },
        { date: "2027-03-15", count: 1 },
        { date: "2027-03-16", count: 3 }
      ]),
    /** The holiday leaderboard contests. Times are exact moments (with their Pacific offset). */
    contests: z
      .object({
        thanksgiving: thanksgivingContestSchema,
        christmas: christmasContestSchema
      })
      .prefault({})
  })
  .prefault({});

export type EventsPolicy = z.infer<typeof eventsPolicySchema>;
export type ThanksgivingContestPolicy = EventsPolicy["contests"]["thanksgiving"];
export type ChristmasContestPolicy = EventsPolicy["contests"]["christmas"];

export const DEFAULT_EVENTS_POLICY: EventsPolicy = eventsPolicySchema.parse(undefined);
