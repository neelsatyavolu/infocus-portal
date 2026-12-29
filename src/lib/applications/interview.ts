import { plainText, type ApplicationAnswers } from "@/src/lib/applications/answers";

export type InterviewQuestion = {
  key: string;
  /** Rough minutes to spend, so the whole guide lands at 10–15 minutes. */
  minutes: number;
  question: string;
  /** What a strong answer sounds like, for the interviewers. */
  listenFor: string;
};

const QUOTE_WORDS = 18;

/** The first few words of an answer, so the question can point back at it. */
function quote(value: string) {
  const words = plainText(value).split(/\s+/).filter(Boolean);
  if (!words.length) return "";
  const head = words.slice(0, QUOTE_WORDS).join(" ");
  return words.length > QUOTE_WORDS ? `${head}…` : head;
}

function list(items: string[]) {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/**
 * A 10–15 minute interview built from one application: an opener, follow-ups on each section,
 * two producing scenarios and a close. Pure, so the review page and the print sheet match.
 */
export function interviewGuide(answers: ApplicationAnswers): InterviewQuestion[] {
  const commitments = plainText(answers.commitments);
  const skills = [...answers.skills, ...answers.customSkills];
  const change = quote(answers.answer1);
  const wentWrong = quote(answers.answer2);
  const why = quote(answers.answer3);

  const questions: (InterviewQuestion | null)[] = [
    {
      key: "why",
      minutes: 1.5,
      question: why
        ? `You wrote about why you want this: "${why}" What do you want reporters to say about working with you?`
        : "Why do you want to be a producer next year, and what do you want reporters to say about working with you?",
      listenFor: "A reason beyond the title: helping reporters, better packages, running the class well."
    },
    {
      key: "time",
      minutes: 1.5,
      question: commitments && !/^none\.?$/i.test(commitments)
        ? `You listed ${commitments}${answers.hours ? ` (about ${answers.hours} hours a week)` : ""}. Walk us through a normal week next year: when does InFocus work actually happen?`
        : "Walk us through a normal week next year: when does InFocus work actually happen, and what would you drop if it got busy?",
      listenFor: "A realistic plan for reviewing on time (pitches, A-roll, cuts), not just \"I'll make it work\"."
    },
    {
      key: "change",
      minutes: 2,
      question: change
        ? `You wrote that InFocus should change this: "${change}" Who would you need on board, and what's the first thing you'd do in the first two weeks?`
        : "What's one thing InFocus should change next year? Who would you need on board, and what would you do first?",
      listenFor: "Specific first steps and who they'd talk to. Is it realistic in a school year?"
    },
    {
      key: "went-wrong",
      minutes: 2,
      question: wentWrong
        ? `You wrote about something you're working on: "${wentWrong}" How is that going now, and how would it show up in the way you'd run a package as a producer?`
        : "What's something about yourself you're working to get better at, and what are you doing about it?",
      listenFor: "Honest about a real weakness, names what they're actually doing about it, and connects it to how they'd lead."
    },
    {
      key: "rough-cut",
      minutes: 2,
      question: answers.airDecision
        ? `On the package review you said "${answers.airDecision}". What's the single biggest problem you saw, and how would you tell the reporter, word for word?`
        : "On the package review, what's the single biggest problem you saw, and how would you tell the reporter, word for word?",
      listenFor: "Leads with a story-level issue, not only technical nitpicks, and gives the note kindly and clearly."
    },
    {
      key: "missed-deadline",
      minutes: 1.5,
      question: "A reporter you're producing has missed their pitch and their A-roll is due tomorrow, and they've stopped answering messages. What do you do, step by step?",
      listenFor: "Reaches out directly, finds out why, makes a plan with them, and loops in an executive producer or the adviser when needed."
    },
    {
      key: "disagree",
      minutes: 1,
      question: "Another producer tells your reporter to ignore a note you gave on their cut. How do you handle it?",
      listenFor: "Talks to the other producer first, privately; keeps the reporter out of the middle; cares about the package, not winning."
    },
    skills.length
      ? {
          key: "skills",
          minutes: 1,
          question: `You said you're highly proficient in ${list(skills.slice(0, 4))}${skills.length > 4 ? " and more" : ""}. Which one would you teach a first-year reporter, and how?`,
          listenFor: "Can explain the skill simply, with a plan to teach it, not just do it themselves."
        }
      : null,
    {
      key: "close",
      minutes: 1,
      question: "Is there anything we didn't ask that you want us to know? Any questions for us?",
      listenFor: "Anything new that changes the picture."
    }
  ];
  return questions.filter((question): question is InterviewQuestion => question !== null);
}

export function interviewMinutes(questions: InterviewQuestion[]) {
  return questions.reduce((total, question) => total + question.minutes, 0);
}

/** One question the interviewers asked, matched to the guide when it lines up, and the answer in brief. */
export type InterviewAnswer = { key: string | null; question: string; summary: string };
export type InterviewAnswers = { answers: InterviewAnswer[]; model: string; at: string };

const MAX_ANSWERS = 40;

function cleanAnswer(value: unknown, keys: Set<string>): InterviewAnswer | null {
  if (!value || typeof value !== "object") return null;
  const row = value as { key?: unknown; question?: unknown; summary?: unknown };
  const question = String(row.question ?? "").trim().slice(0, 400);
  const summary = String(row.summary ?? "").trim().slice(0, 1200);
  if (!question || !summary) return null;
  const key = typeof row.key === "string" && keys.has(row.key) ? row.key : null;
  return { key, question, summary };
}

/** The model's JSON reply as answers; keys it made up become "other questions". */
export function parseInterviewReply(content: string, keys: string[]): InterviewAnswer[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new Error("The AI reply wasn't valid JSON. Try again.");
  }
  const rows = (parsed as { questions?: unknown })?.questions;
  if (!Array.isArray(rows)) throw new Error("The AI reply had no questions. Try again.");
  const known = new Set(keys);
  return rows.map((row) => cleanAnswer(row, known)).filter((row): row is InterviewAnswer => row !== null).slice(0, MAX_ANSWERS);
}

/** A stored Application.interviewAnswers value, or null when missing or malformed. */
export function parseInterviewAnswers(value: unknown, keys: string[]): InterviewAnswers | null {
  if (!value || typeof value !== "object") return null;
  const stored = value as { answers?: unknown; model?: unknown; at?: unknown };
  if (!Array.isArray(stored.answers)) return null;
  const known = new Set(keys);
  return {
    answers: stored.answers.map((row) => cleanAnswer(row, known)).filter((row): row is InterviewAnswer => row !== null),
    model: String(stored.model ?? ""),
    at: String(stored.at ?? "")
  };
}
