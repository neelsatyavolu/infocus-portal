import { EMPTY_ANSWERS, NO_SECOND_CHOICE, type ApplicationAnswers } from "@/src/lib/applications/answers";
import type { ApplicationConfig } from "@/src/lib/applications/config";

/**
 * Made-up applicants for manager rounds (see mock.ts). Answers are keyed by the default template's
 * position keys; a position an exec added in Settings gets short placeholder answers.
 */

export type ManagerMock = { name: string; draft: boolean; answers: ApplicationAnswers };

const STRONG: Record<string, string[]> = {
  social: [
    "I already run my club's Instagram and I like making the kind of posts people actually stop for. InFocus makes great packages that barely get seen outside the classroom, and I want to fix that.",
    "I run the Instagram for my dance team (about 900 followers). I plan a weekly post calendar, make Reels in CapCut and graphics in Canva, and our story views doubled this fall.",
    "First, a 20-second Reel cut from the best package of the week with a hook in the first second. Second, a \"guess the shot\" story poll the day before a livestream, linking to the stream."
  ],
  livestream: [
    "I've crewed five livestreams this year and I like the logistics side: getting everyone in the right place on time. I'd rather plan the stream than just show up to it.",
    "I'm free after school Monday through Thursday. I have a club meeting most Fridays, but I can move it for big games.",
    "The week before, I'd confirm the game time with the coach, post a crew sign-up in class and check the switcher and encoder. Day of, I'd arrive an hour early to test the internet. If the stream drops, I'd switch to the backup hotspot and post an update."
  ],
  equipment: [
    "I'm in the studio almost every lunch already and I notice when things are out of place. I want everyone to be able to find a charged camera when they need one.",
    "I shoot on the Sony cameras every week and know the lav and shotgun mics well. I'd need to learn the switcher and the lighting kit in more depth.",
    "I'd check the sign-out log, message the person who had it, and ask the next person who used the bag. Then I'd add a quick check-in where every bag is opened and checked against a list when it comes back."
  ],
  website: [
    "I like making things look organized online, and I want our website to feel as current as our shows are.",
    "I've built two sites on WordPress for school projects and I upload videos to my own YouTube channel.",
    "I'd set a phone reminder for 8:15 on show days and train a backup person who can post when I can't. I'd also add a playlist per semester on YouTube so old shows are easy to find."
  ]
};

function positionAnswers(config: ApplicationConfig, keys: string[], strong: boolean) {
  return Object.fromEntries(
    keys.map((key) => {
      const position = config.positions.find((item) => item.key === key);
      const written = position?.questions.map((_, index) => (strong ? STRONG[key]?.[index] : undefined) ?? "I think I'd be good at this and I'd work hard at it.") ?? [];
      return [key, written];
    })
  );
}

type Persona = { name: string; grade: string; years: string; first: number; second: number | null; strong: boolean; draft?: boolean; answer1: string; answer2: string };

const PERSONAS: Persona[] = [
  {
    name: "Abby Mock",
    grade: "11",
    years: "2nd year",
    first: 0,
    second: 3,
    strong: true,
    answer1:
      "Last spring I organized our club's fundraiser bake sale. Two volunteers dropped out the night before, so I texted the group, split their shifts and baked an extra batch myself. We still made our goal.",
    answer2: "I learned to ask for feedback early. My first package needed a full re-cut because I waited until the final cut to show my producer."
  },
  {
    name: "Otto Mock",
    grade: "10",
    years: "1st year",
    first: 2,
    second: 1,
    strong: true,
    answer1:
      "For our robotics competition I was in charge of packing the parts. When we got there a battery was missing, so I borrowed one from another team and made a packing checklist for next time.",
    answer2: "I learned how much a shoot depends on gear being ready. Twice we lost time because a battery wasn't charged."
  },
  {
    name: "Sage Mock",
    grade: "12",
    years: "3rd year",
    first: 1,
    second: null,
    strong: true,
    answer1: "I coordinated carpools for the whole cross-country team this fall. When a parent cancelled last minute, I called through the list until I found a replacement.",
    answer2: "I learned that a stream only goes well if the crew knows their jobs before they arrive, so I started sending roles the day before."
  },
  {
    name: "Milo Mock",
    grade: "9",
    years: "1st year",
    first: 3,
    second: 0,
    strong: false,
    draft: true,
    answer1: "I do my homework on time.",
    answer2: ""
  }
];

export function managerMocks(config: ApplicationConfig): ManagerMock[] {
  const keys = config.positions.map((position) => position.key);
  return PERSONAS.map((persona) => {
    const first = keys[persona.first % Math.max(keys.length, 1)] ?? "";
    const second = persona.second === null ? NO_SECOND_CHOICE : (keys[persona.second % Math.max(keys.length, 1)] ?? NO_SECOND_CHOICE);
    const chosen = [first, second].filter((key) => key && key !== NO_SECOND_CHOICE);
    return {
      name: persona.name,
      draft: Boolean(persona.draft),
      answers: {
        ...EMPTY_ANSWERS,
        grade: config.gradeOptions.includes(persona.grade) ? persona.grade : (config.gradeOptions[0] ?? ""),
        years: config.yearsOptions.includes(persona.years) ? persona.years : (config.yearsOptions[0] ?? ""),
        currentRole: config.roles[0] ?? "",
        commitments: persona.draft ? "" : "A sport and one club.",
        hours: config.hoursOptions[1] ?? config.hoursOptions[0] ?? "",
        skills: config.skills.slice(persona.first, persona.first + 3),
        availability: persona.strong ? config.availabilityOptions.slice(persona.first, persona.first + 4) : [],
        firstChoice: first,
        secondChoice: second === first ? NO_SECOND_CHOICE : second,
        positionAnswers: positionAnswers(config, chosen, persona.strong),
        answer1: persona.answer1,
        answer2: persona.answer2
      }
    };
  });
}
