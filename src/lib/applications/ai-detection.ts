import { z } from "zod";
import { chosenPositions, countWords, type ApplicationAnswers } from "@/src/lib/applications/answers";
import type { ApplicationConfig } from "@/src/lib/applications/config";

/**
 * The Pangram AI-writing check (src/server/applications/ai-detection.ts): every written answer over
 * AI_DETECTION_MIN_WORDS words gets Pangram's share of AI-written text, stored per answer key on
 * Application.aiDetection. Reviewers only; applicants never see it.
 */

export const AI_DETECTION_MIN_WORDS = 100;

/** Stable key for a manager-round position answer. */
export function positionAnswerKey(positionKey: string, index: number) {
  return `position.${positionKey}.${index}`;
}

type DetectionConfig = Pick<ApplicationConfig, "kind" | "positions">;

/** The answers to scan, in form order: [{ key, text }] for each one over the word floor. */
export function detectableAnswers(answers: ApplicationAnswers, config: DetectionConfig) {
  const candidates =
    config.kind === "manager"
      ? [
          ...chosenPositions(answers, config).flatMap((position) =>
            position.questions.map((_, index) => ({ key: positionAnswerKey(position.key, index), text: answers.positionAnswers[position.key]?.[index] ?? "" }))
          ),
          { key: "answer1", text: answers.answer1 },
          { key: "answer2", text: answers.answer2 },
          { key: "answer3", text: answers.answer3 }
        ]
      : [
          { key: "answer1", text: answers.answer1 },
          { key: "answer2", text: answers.answer2 },
          { key: "answer3", text: answers.answer3 },
          { key: "cutSummary", text: answers.cutSummary },
          { key: "airReason", text: answers.airReason }
        ];
  return candidates.filter((item) => countWords(item.text) > AI_DETECTION_MIN_WORDS);
}

const fraction = z.number().min(0).max(1);

const resultSchema = z.object({
  hash: z.string(),
  words: z.number().int().min(0),
  fractionAi: fraction,
  fractionAiAssisted: fraction,
  fractionHuman: fraction,
  headline: z.string().max(120),
  checkedAt: z.string()
});

const failureSchema = z.object({ hash: z.string(), error: z.string().max(300), checkedAt: z.string() });

export type AiDetectionResult = z.infer<typeof resultSchema> & { error?: undefined };
export type AiDetectionFailure = z.infer<typeof failureSchema>;
export type AiDetectionEntry = AiDetectionResult | AiDetectionFailure;
export type AiDetectionMap = Record<string, AiDetectionEntry>;

/** Application.aiDetection, with anything malformed dropped. */
export function parseAiDetection(value: unknown): AiDetectionMap {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const entries = Object.entries(value as Record<string, unknown>).flatMap(([key, raw]): [string, AiDetectionEntry][] => {
    const result = resultSchema.safeParse(raw);
    if (result.success) return [[key, result.data]];
    const failure = failureSchema.safeParse(raw);
    return failure.success ? [[key, failure.data]] : [];
  });
  return Object.fromEntries(entries);
}

/** Tag tone for a share of AI-written text. */
export function aiDetectionTone(fractionAi: number) {
  if (fractionAi >= 0.5) return "danger" as const;
  if (fractionAi >= 0.2) return "warning" as const;
  return "success" as const;
}
