import { z } from "zod";
import { DEFAULT_INTERVIEW_SLOTS } from "@/src/lib/applications/interviews";
import { DEFAULT_MANAGER_CONFIG } from "@/src/lib/applications/manager-template";

/**
 * The editable content of an application round. A round is one of two kinds: "producer" (the
 * EP/AP template: facts, short answers, video, rough cut; see
 * docs/superpowers/specs/2026-11-12-applicant-portal-design.md) or "manager" (positions with
 * their duties, 1st/2nd choice, per-position questions, facts and short answers; no video or rough
 * cut). Stored as ApplicationRound.config.
 * `roughCut.answerKey`, `rubric` and decision internals are reviewer-only: use applicantConfig()
 * before anything goes to an applicant.
 */

const text = (max: number) => z.string().trim().max(max);
const list = (maxItems: number, maxLen = 80) => z.array(text(maxLen).min(1)).max(maxItems);

export const decisionToneSchema = z.enum(["success", "info", "neutral", "danger"]);
export const applicationKindSchema = z.enum(["producer", "manager"]);
export type ApplicationKind = z.infer<typeof applicationKindSchema>;

/** A manager position: what applicants read before choosing, and the questions they answer for it. */
const positionSchema = z.object({
  key: text(40).min(1),
  title: text(80).min(1),
  summary: text(500),
  /** One duty per line; a line starting with "- " is a sub-point of the line above. */
  duties: list(24, 300),
  questions: z.array(z.object({ prompt: text(500).min(1), maxWords: z.number().int().min(10).max(1000) })).min(1).max(4),
  /** Applicants who pick this position see the "When you're usually free" checkboxes. */
  asksAvailability: z.boolean().default(false)
});

export const MAX_POSITIONS = 6;

export const applicationConfigSchema = z.object({
  kind: applicationKindSchema,
  /** Manager rounds only: the positions applicants pick a 1st and 2nd choice from. */
  positions: z.array(positionSchema).max(MAX_POSITIONS),
  /** Manager rounds only: lunch / after-school times applicants can check. */
  availabilityOptions: list(14, 40),
  roles: list(12),
  skills: list(20),
  gradeOptions: list(6, 20),
  yearsOptions: list(6, 20),
  hoursOptions: list(8, 20),
  questions: z
    .array(z.object({ prompt: text(500).min(1), maxWords: z.number().int().min(10).max(1000), softMinWords: z.number().int().min(0).max(1000) }))
    .min(1)
    .max(3),
  roughCut: z.object({
    instructions: text(1000),
    context: text(1000),
    /** The popup applicants see when they open the full-screen package review. */
    briefing: text(3000),
    answerKey: text(4000),
    categories: list(12, 40).min(1),
    minNotes: z.number().int().min(0).max(50),
    maxNotes: z.number().int().min(1).max(50),
    noteMaxChars: z.number().int().min(20).max(2000),
    summaryPrompt: text(500).min(1),
    summaryMaxWords: z.number().int().min(10).max(1000),
    airOptions: list(6, 60).min(1),
    airReasonMaxWords: z.number().int().min(5).max(200)
  }),
  /** The short video of themselves applicants upload (InFocus Drive; see src/lib/applications/video.ts). */
  video: z.object({
    prompt: text(1500).min(1),
    maxSeconds: z.number().int().min(10).max(600)
  }),
  rubric: z.array(z.object({ key: text(40).min(1), label: text(80).min(1), description: text(300) })).min(1).max(10),
  /** Decision desk: each exec picks this many applicants per list (one person per list at most). */
  pickLists: z.array(z.object({ key: text(40).min(1), label: text(80).min(1), count: z.number().int().min(1).max(20) })).min(1).max(MAX_POSITIONS),
  decisions: z
    .array(z.object({ key: text(40).min(1), label: text(80).min(1), message: text(2000), tone: decisionToneSchema }))
    .min(1)
    .max(8),
  /** Shown with the short answers and next to the attestation; empty hides it. */
  aiPolicy: text(2000),
  attestation: text(300).min(1),
  /** Dated interview slots; applicants are placed in them after the deadline. */
  interviewSlots: z
    .array(z.object({ id: text(40).min(1), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), time: text(40) }))
    .max(60)
});

export type ApplicationConfig = z.infer<typeof applicationConfigSchema>;
export type DecisionOption = ApplicationConfig["decisions"][number];
export type PickList = ApplicationConfig["pickLists"][number];
export type ManagerPosition = ApplicationConfig["positions"][number];

export const DEFAULT_APPLICATION_CONFIG: ApplicationConfig = {
  kind: "producer",
  positions: [],
  availabilityOptions: [],
  roles: ["Reporter", "Associate Producer", "Executive Producer", "Show & Technical Director", "Livestream Director", "Digital Director"],
  skills: [
    "Premiere / editing",
    "Camera",
    "Audio",
    "Graphics",
    "Livestream / switcher",
    "Writing / scripting",
    "Social media",
    "Web / WordPress",
    "On-air",
    "Management / scheduling",
    "Lighting",
    "Reporting / interviewing",
    "Photography",
    "Teaching / mentoring"
  ],
  gradeOptions: ["11", "12"],
  yearsOptions: ["1", "2", "3+"],
  hoursOptions: ["0–5", "5–10", "10–15", "15–20", "20+"],
  questions: [
    { prompt: "What's one thing InFocus should change next year, and how would you make it happen?", maxWords: 150, softMinWords: 50 },
    {
      prompt: "What's something about yourself, as a person, that you're working to get better at? How does it show up in your life, and what are you doing about it?",
      maxWords: 150,
      softMinWords: 50
    },
    { prompt: "Why do you want to be an Executive Producer, and what would you bring to the role?", maxWords: 150, softMinWords: 50 }
  ],
  roughCut: {
    instructions:
      "You're the producer. Watch this rough cut and give the reporter the notes you'd actually give them before it airs. Be specific and prioritize.",
    context: "",
    briefing:
      "Hey applicants! Here's a package made by all of the current executive producers. We made it two years ago, so don't be afraid to critique it - we want you to give it feedback like you would any other package!\n\nSome background: we went to San Francisco one day to film a [cherry blossom festival](https://sfcherryblossom.org/), and we filmed b-roll of the festival and some interviews.\n\nIn this review screen, give feedback on things that are timestamp-related. This means you can save your overall, general and broad feedback on the package for later, but time-specific issues, such as framing, technical issues, etc., should be entered in the sidebar.\n\nGood luck!\n\nNote: You'll be asked later whether this package should be aired or not. Assume it's due to air this week and the reporter has one more day to make changes.",
    answerKey: "",
    categories: [
      "Story / Structure",
      "Interviews / Sound bites",
      "Video / B-roll",
      "Audio",
      "Graphics / Lower thirds",
      "Accuracy / Ethics",
      "Other"
    ],
    minNotes: 3,
    maxNotes: 20,
    noteMaxChars: 300,
    summaryPrompt: "Your overall feedback on the package",
    summaryMaxWords: 150,
    airOptions: ["Ready to air", "Air after fixes", "Not ready, needs a re-cut"],
    airReasonMaxWords: 40
  },
  video: {
    prompt:
      "Film a video of yourself, 90 seconds or less. What you talk about is up to you: who you are, what you make, what you care about. Some colleges ask for a short video like this with your application, so feel free to make it one you could send them too. We'll watch it as producers, so we care how it's made as much as what you say: framing, lighting, focus, audio and editing.",
    maxSeconds: 90
  },
  rubric: [
    { key: "vision", label: "Vision", description: "Short answer 1: a specific, realistic change with a concrete plan" },
    { key: "ownership", label: "Ownership", description: "Short answer 2: honest about a real part of themselves they want to improve, with concrete steps they're taking" },
    { key: "spotting", label: "Spotting problems", description: "Rough cut: catches the real story problems (structure, angle, interviews, what's missing) and how the package could be better, not just technical nitpicks" },
    { key: "judgment", label: "Prioritization & judgment", description: "Rough cut: the overall feedback puts the most important fixes first; the air decision is sound" },
    { key: "communication", label: "Communication", description: "Rough cut: notes are clear, specific, actionable and respectful to the reporter" }
  ],
  pickLists: [
    { key: "ep", label: "Executive Producer", count: 2 },
    { key: "ap", label: "Associate Producer", count: 3 }
  ],
  decisions: [
    {
      key: "accepted_ep",
      label: "Accepted: Executive Producer",
      message: "Congratulations! We're very happy to let you know that you've been selected as an Executive Producer for InFocus next year. Thank you for all the time and effort you put into your application, and we're really excited to work with you.\n\nPlease keep your result to yourself until the full team is announced. If you have any questions before then, feel free to reach out to any of the current executive producers.",
      tone: "success"
    },
    {
      key: "accepted_ap",
      label: "Accepted: Associate Producer",
      message: "Congratulations! We're very happy to let you know that you've been selected as an Associate Producer for InFocus next year. Thank you for all the time and effort you put into your application, and we're really excited to work with you.\n\nPlease keep your result to yourself until the full team is announced. If you have any questions before then, feel free to reach out to any of the current executive producers.",
      tone: "info"
    },
    {
      key: "not_selected",
      label: "Not selected",
      message: "Thank you so much for applying to be a producer for InFocus next year. We read every application carefully and really appreciate the time and effort you put into yours. Unfortunately, we weren't able to offer you a producer position this year.\n\nWe know this isn't the news you were hoping for, and we hope you'll keep growing with InFocus. If you'd like to talk about your application, feel free to reach out to any of the current executive producers.",
      tone: "neutral"
    }
  ],
  aiPolicy:
    "This application has a zero-AI policy. Don't use a large language model (ChatGPT, Claude, Gemini or anything similar) to write any of your responses, or to help with your writing or ideas. Paraphrasing an AI's work is also prohibited and will be flagged. The only exception is minimal use for light edits.\n\nWe'll run your application through two accurate AI detectors. Any application with an average AI score of 50% or above will be rejected, no exceptions.",
  attestation: "I wrote this myself and followed the AI policy above.",
  interviewSlots: DEFAULT_INTERVIEW_SLOTS
};

/** The AI read's top score per rubric item: one overall score out of 100 for manager rounds, 1–5 per criterion otherwise. */
export function aiScoreMax(config: Pick<ApplicationConfig, "kind">) {
  return config.kind === "manager" ? 100 : 5;
}

/** The template a new round of this kind starts from. */
export function defaultConfig(kind: ApplicationKind): ApplicationConfig {
  return kind === "manager" ? DEFAULT_MANAGER_CONFIG : DEFAULT_APPLICATION_CONFIG;
}

function kindOf(value: unknown): ApplicationKind {
  const kind = value && typeof value === "object" ? (value as { kind?: unknown }).kind : undefined;
  return kind === "manager" ? "manager" : "producer";
}

/**
 * A stored config, repaired against its kind's defaults so older rows keep working after fields are
 * added. Rows saved before kinds existed are producer rounds.
 */
export function parseApplicationConfig(value: unknown): ApplicationConfig {
  const defaults = defaultConfig(kindOf(value));
  const merged = mergeDefaults(defaults, value);
  const parsed = applicationConfigSchema.safeParse(merged);
  return parsed.success ? parsed.data : defaults;
}

function mergeDefaults(defaults: ApplicationConfig, value: unknown): unknown {
  if (!value || typeof value !== "object") return defaults;
  const input = value as Record<string, unknown>;
  const roughCut = input.roughCut && typeof input.roughCut === "object" ? input.roughCut : {};
  const video = input.video && typeof input.video === "object" ? input.video : {};
  return { ...defaults, ...input, roughCut: { ...defaults.roughCut, ...roughCut }, video: { ...defaults.video, ...video } };
}

/** What an applicant may see of the config: no answer key, rubric or decision messages. */
export function applicantConfig(config: ApplicationConfig) {
  const cut = config.roughCut;
  const roughCut = {
    instructions: cut.instructions,
    context: cut.context,
    briefing: cut.briefing,
    categories: cut.categories,
    minNotes: cut.minNotes,
    maxNotes: cut.maxNotes,
    noteMaxChars: cut.noteMaxChars,
    summaryPrompt: cut.summaryPrompt,
    summaryMaxWords: cut.summaryMaxWords,
    airOptions: cut.airOptions,
    airReasonMaxWords: cut.airReasonMaxWords
  };
  return {
    kind: config.kind,
    positions: config.positions,
    availabilityOptions: config.availabilityOptions,
    roles: config.roles,
    skills: config.skills,
    gradeOptions: config.gradeOptions,
    yearsOptions: config.yearsOptions,
    hoursOptions: config.hoursOptions,
    questions: config.questions,
    roughCut,
    video: config.video,
    aiPolicy: config.aiPolicy,
    attestation: config.attestation
  };
}

export type ApplicantConfig = ReturnType<typeof applicantConfig>;
