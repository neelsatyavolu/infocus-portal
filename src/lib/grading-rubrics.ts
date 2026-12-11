import { z } from "zod";

/**
 * Quality rubrics for Final Cut grading. An executive producer scores a cut against a rubric's
 * categories; the total, scaled to the quality part (25), fills that member's Quality box. The two
 * presets live here, in code, for everyone; custom rubrics are saved per executive (GradingRubric).
 * Rubric tallies are a grading aid only: the saved grade is still the quality number.
 */

export const RUBRIC_NAME_MAX = 60;
export const RUBRIC_CRITERIA_MAX = 12;
export const RUBRIC_LABEL_MAX = 60;
export const RUBRIC_DESCRIPTION_MAX = 400;
export const RUBRIC_POINTS_MAX = 100;
/** Custom rubrics one executive can keep. */
export const RUBRICS_PER_USER_MAX = 20;

export const rubricCriterionSchema = z.object({
  id: z.string().trim().min(1).max(40),
  label: z.string().trim().min(1, "Every category needs a name.").max(RUBRIC_LABEL_MAX),
  description: z.string().trim().max(RUBRIC_DESCRIPTION_MAX).default(""),
  maxPoints: z
    .number()
    .positive("Every category needs points above 0.")
    .max(RUBRIC_POINTS_MAX)
    .refine((value) => Number.isInteger(value * 2), "Points go in steps of 0.5.")
});

export const rubricInputSchema = z.object({
  name: z.string().trim().min(1, "Give the rubric a name.").max(RUBRIC_NAME_MAX),
  criteria: z
    .array(rubricCriterionSchema)
    .min(1, "Add at least one category.")
    .max(RUBRIC_CRITERIA_MAX)
    .refine((criteria) => new Set(criteria.map((criterion) => criterion.id)).size === criteria.length, {
      message: "Category ids must be unique."
    })
});

export type RubricCriterion = z.infer<typeof rubricCriterionSchema>;
export type RubricInput = z.infer<typeof rubricInputSchema>;
export type Rubric = RubricInput & { id: string; preset: boolean };

export const BALANCED_PRESET: Rubric = {
  id: "preset:balanced",
  preset: true,
  name: "Balanced",
  criteria: [
    {
      id: "story",
      label: "Story & focus",
      description:
        "A clear, specific angle, not just a topic. Strong open, a beginning, middle and end, and the viewer knows why it matters.",
      maxPoints: 5
    },
    {
      id: "interviews",
      label: "Interviews & SOTs",
      description:
        "Relevant, varied sources. Short, emotional or informative soundbites (not facts the reporter could say). Subjects framed on the thirds with lead room, looking just off camera.",
      maxPoints: 4
    },
    {
      id: "framing",
      label: "Shot composition & camera",
      description:
        "Steady (tripod or braced), in focus, well exposed and white balanced. Rule of thirds, good headroom, no distracting backgrounds.",
      maxPoints: 4
    },
    {
      id: "broll",
      label: "B-roll & sequences",
      description:
        "Wide, medium and tight sequences that show the story. Pictures match the narration; no jump cuts or repeated shots.",
      maxPoints: 4
    },
    {
      id: "audio",
      label: "Audio & NAT sound",
      description: "Clean, even levels with no wind, hum or clipping. NAT sound is present and used under and between sound.",
      maxPoints: 3
    },
    {
      id: "writing",
      label: "Writing & voiceover",
      description: "Conversational, active writing that writes to the pictures. Clear, confident delivery.",
      maxPoints: 3
    },
    {
      id: "editing",
      label: "Editing & polish",
      description:
        "Good pacing and length, clean transitions, lower thirds spelled correctly, accurate facts, a clear close.",
      maxPoints: 2
    }
  ]
};

export const NAT_STORY_PRESET: Rubric = {
  id: "preset:nat-story",
  preset: true,
  name: "NAT sound / story",
  criteria: [
    {
      id: "storytelling",
      label: "Storytelling & character",
      description:
        "Tells a story, not a topic: a person at the centre, a clear arc, a moment that makes the viewer feel something, and a strong open and close.",
      maxPoints: 7
    },
    {
      id: "nat",
      label: "NAT sound",
      description:
        "Opens on or near NAT sound, uses NAT pops to break up voiceover, lets moments breathe, and keeps NAT under VO and soundbites.",
      maxPoints: 6
    },
    {
      id: "interviews",
      label: "Interviews & SOTs",
      description: "Soundbites carry emotion and move the story forward. Subjects framed on the thirds with lead room.",
      maxPoints: 3
    },
    {
      id: "broll",
      label: "B-roll & sequences",
      description: "Wide, medium and tight sequences that show action and match the sound.",
      maxPoints: 3
    },
    {
      id: "framing",
      label: "Shot composition & camera",
      description: "Steady, in focus, well exposed and white balanced, with good headroom.",
      maxPoints: 2
    },
    {
      id: "writing",
      label: "Writing & voiceover",
      description: "Writes to the pictures and around the NAT sound instead of over it. Clear delivery.",
      maxPoints: 2
    },
    {
      id: "polish",
      label: "Audio levels & editing polish",
      description: "Even levels, clean cuts, good pacing, lower thirds spelled correctly.",
      maxPoints: 2
    }
  ]
};

export const RUBRIC_PRESETS: readonly Rubric[] = [BALANCED_PRESET, NAT_STORY_PRESET];

export function rubricTotal(criteria: readonly RubricCriterion[]) {
  return criteria.reduce((sum, criterion) => sum + criterion.maxPoints, 0);
}

function roundTenth(value: number) {
  return Math.round(value * 10) / 10;
}

/**
 * Quality points from rubric scores: the earned share of the rubric's total, scaled to `partMax`
 * and rounded to the tenth. Each score is held between 0 and its category's points; a category
 * with no score counts as 0. Null when nothing is scored yet.
 */
export function rubricQuality(
  criteria: readonly RubricCriterion[],
  scores: Readonly<Record<string, number | null | undefined>>,
  partMax: number
): number | null {
  const total = rubricTotal(criteria);
  if (total <= 0) return null;
  let scored = false;
  let earned = 0;
  for (const criterion of criteria) {
    const score = scores[criterion.id];
    if (score == null || !Number.isFinite(score)) continue;
    scored = true;
    earned += Math.min(Math.max(score, 0), criterion.maxPoints);
  }
  return scored ? roundTenth((earned / total) * partMax) : null;
}

/** Saved criteria JSON back to criteria, dropping anything malformed (null when nothing usable). */
export function parseStoredCriteria(value: unknown): RubricCriterion[] | null {
  const parsed = rubricInputSchema.shape.criteria.safeParse(value);
  return parsed.success ? parsed.data : null;
}
