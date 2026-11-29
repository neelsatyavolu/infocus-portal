import type { AssistantAudience } from "@/src/lib/assistant-access";
import { teleprompterAppOrigin } from "@/src/lib/hosts";

export type AssistantPlacePreview = {
  id: string;
  title: string;
  href: string;
  hint: string;
  external?: boolean;
  newTab?: boolean;
  /** Set on a cycle switch: Go saves this cycle as the student's pick and reloads instead of following href. */
  switchToCycle?: number;
};

type AssistantPlace = {
  id: string;
  label: string;
  href: string;
  hint: string;
  aliases: string[];
  audiences: readonly AssistantAudience[];
  external?: boolean;
  newTab?: boolean;
};

const ALL: readonly AssistantAudience[] = ["member", "associate", "executive", "admin"];
const PRODUCERS: readonly AssistantAudience[] = ["associate", "executive", "admin"];
const EXECS: readonly AssistantAudience[] = ["executive", "admin"];
const CYCLE_TABS: readonly AssistantAudience[] = ["member", "associate"];
const STUDENT_GRADES: readonly AssistantAudience[] = ["member", "associate"];

export const ASSISTANT_PLACES: readonly AssistantPlace[] = [
  {
    id: "announcements",
    label: "Announcements",
    href: "/announcements",
    hint: "Left sidebar, under Class",
    aliases: ["announcement", "bulletin"],
    audiences: ALL
  },
  {
    id: "dashboard",
    label: "Dashboard",
    href: "/dashboard",
    hint: "Left sidebar, at the top",
    aliases: ["home", "packages", "my packages"],
    audiences: ["member"]
  },
  {
    id: "packages",
    label: "Packages",
    href: "/dashboard",
    hint: "Left sidebar, at the top (called Home for executives)",
    aliases: ["dashboard", "home", "projects", "workspace"],
    audiences: PRODUCERS
  },
  {
    id: "grades",
    label: "Grades",
    href: "/grades",
    hint: "Left sidebar, at the top",
    aliases: ["grade", "my grades", "all grades"],
    audiences: STUDENT_GRADES
  },
  {
    id: "master-calendar",
    label: "Master Calendar",
    href: "/master-calendar",
    hint: "Left sidebar → Calendar",
    aliases: ["calendar", "anchors", "pa", "cast"],
    audiences: ALL
  },
  {
    id: "package-cycles",
    label: "Cycle Dates",
    href: "/package-cycles",
    hint: "Left sidebar → Calendar, then the Cycle Dates tab",
    aliases: ["package cycles", "deadlines", "due dates"],
    audiences: ALL
  },
  {
    id: "drive",
    label: "InFocus Drive",
    href: "https://drive.infocusportal.com",
    hint: "Left sidebar, under Tools",
    aliases: ["drive", "nas", "files"],
    audiences: ALL,
    external: true,
    newTab: true
  },
  {
    id: "teleprompter",
    label: "Teleprompter",
    href: teleprompterAppOrigin(),
    hint: "Left sidebar, under Tools",
    aliases: ["prompter", "script"],
    audiences: ALL,
    external: true
  },
  {
    id: "information",
    label: "Cycle guide",
    href: "/information",
    hint: "Left sidebar → My package, then Cycle guide in the stage bar",
    aliases: ["information", "the cycle", "cycle rules", "info"],
    audiences: CYCLE_TABS
  },
  {
    id: "brainstorming",
    label: "Brainstorming",
    href: "/brainstorming",
    hint: "Left sidebar → My package, then pick the stage in the stage bar",
    aliases: ["brainstorm", "proof of contact", "contact"],
    audiences: CYCLE_TABS
  },
  {
    id: "a-roll",
    label: "A-roll/B-roll",
    href: "/a-roll",
    hint: "Left sidebar → My package, then pick the stage in the stage bar",
    aliases: ["a roll", "b roll", "aroll", "broll", "a-roll", "b-roll"],
    audiences: CYCLE_TABS
  },
  {
    id: "initial-cut",
    label: "Initial Cut",
    href: "/initial-cut",
    hint: "Left sidebar → My package, then pick the stage in the stage bar",
    aliases: ["initial", "rough cut"],
    audiences: CYCLE_TABS
  },
  {
    id: "final-cut",
    label: "Final Cut",
    href: "/final-cut",
    hint: "Left sidebar → My package, then pick the stage in the stage bar",
    aliases: ["final"],
    audiences: CYCLE_TABS
  },
  {
    id: "livestreams",
    label: "Livestream Tracker",
    href: "/livestreams",
    hint: "Left sidebar, under Production: Livestream Tracker",
    aliases: ["livestream", "live stream", "tracker"],
    audiences: ALL
  },
  {
    id: "managers",
    label: "Managers",
    href: "/managers",
    hint: "Left sidebar, under Class",
    aliases: ["manager", "equipment manager", "livestream manager", "website manager", "social media manager"],
    audiences: ALL
  },
  {
    id: "ideas",
    label: "Ideas",
    href: "/ideas",
    hint: "Left sidebar, under Class",
    aliases: ["idea", "story ideas", "package ideas", "pitch ideas", "suggested ideas", "bay area news"],
    audiences: ALL
  },
  {
    id: "coverage",
    label: "Coverage Map",
    href: "/coverage",
    hint: "Left sidebar, under Producing",
    aliases: ["coverage", "coverage map", "coverage gaps", "what we covered", "what are we missing", "campus groups"],
    audiences: PRODUCERS
  },
  {
    id: "story-maker",
    label: "Instagram Post Maker",
    href: "/managers/social-media",
    hint: "Managers → Social media (producers and appointed social media managers)",
    aliases: ["instagram", "instagram post", "instagram story", "post maker", "story maker", "story", "social media", "stories"],
    audiences: ALL
  },
  {
    id: "groups",
    label: "Groups",
    href: "/groups",
    hint: "Left sidebar, under Producing. Open a package for its stage bar: Pitch, Contact, A-roll/B-roll, Initial Cut, Final Cut",
    aliases: ["group", "tiles", "pitch", "review"],
    audiences: PRODUCERS
  },
  {
    id: "members",
    label: "Members",
    href: "/members",
    hint: "Left sidebar → People (under Producing)",
    aliases: ["member notes", "people", "notes"],
    audiences: PRODUCERS
  },
  {
    id: "package-progress",
    label: "Package Cycle",
    href: "/package-progress",
    hint: "Left sidebar, under Producing",
    aliases: ["roster", "package cycle roster"],
    audiences: PRODUCERS
  },
  {
    id: "publishing-queue",
    label: "Publishing Queue",
    href: "/publishing-queue",
    hint: "Left sidebar → The Show, then the Publishing Queue tab",
    aliases: ["queue", "pq", "air date", "show date"],
    audiences: PRODUCERS
  },
  {
    id: "editing",
    label: "Editing",
    href: "/editing",
    hint: "Left sidebar → The Show, then the Editing tab",
    aliases: ["automatic editing", "show editor", "auto edit", "editing machines", "editor mac", "house rules"],
    audiences: PRODUCERS
  },
  {
    id: "grade-editor",
    label: "Grade Editor",
    href: "/grade-editor",
    hint: "Left sidebar, under Producing",
    aliases: ["gradebook", "scores", "grading", "grades"],
    audiences: EXECS
  },
  {
    id: "the-show",
    label: "The Show",
    href: "/show-roles",
    hint: "Left sidebar, under Production",
    aliases: ["show roles", "rundown"],
    audiences: PRODUCERS
  },
  {
    id: "participation",
    label: "Participation",
    href: "/grade-editor?view=participation",
    hint: "Left sidebar → Grade Editor, then the Participation tab",
    aliases: ["class participation"],
    audiences: EXECS
  },
  {
    id: "class-board",
    label: "Class Board",
    href: "/class-board",
    hint: "Left sidebar, under Class",
    aliases: ["class board", "master dashboard", "classroom display"],
    audiences: ALL
  },
  {
    id: "extension-requests",
    label: "Extension Requests",
    href: "/extension-requests",
    hint: "Students: My package, then Extension requests in the stage bar. Producers: left sidebar, under Producing",
    aliases: ["extension", "extensions"],
    audiences: ALL
  },
  {
    id: "submitted",
    label: "Submitted",
    href: "/announcements/submitted",
    hint: "Left sidebar → Announcements, then the Submitted tab",
    aliases: ["submitted announcements"],
    audiences: ALL
  },
  {
    id: "pa-script",
    label: "PA script",
    href: "/announcements/pa",
    hint: "Left sidebar → Announcements, then the PA tab",
    aliases: ["next pa", "pa announcement", "pa announcements"],
    audiences: ALL
  },
  {
    id: "admin",
    label: "Admin Dashboard",
    href: "/admin",
    hint: "Left sidebar, at the bottom. Tabs: Overview (access requests), People, School year, System",
    aliases: ["admin", "accounts", "access requests"],
    audiences: EXECS
  },
  {
    id: "settings",
    label: "Settings",
    href: "/settings",
    hint: "Left sidebar, at the bottom (Notifications, Appearance & playback, Profile, Apps & links)",
    aliases: ["notifications", "account", "appearance", "playback", "theme", "light mode", "profile"],
    audiences: ALL
  },
  {
    id: "passwords",
    label: "Passwords",
    href: "/passwords",
    hint: "Account menu (your picture, top right) → Passwords. Producers, and anyone a login was shared with",
    aliases: ["password", "logins", "shared logins"],
    audiences: ALL
  },
  {
    id: "equipment",
    label: "Equipment",
    href: "/equipment",
    hint: "Not in the sidebar. Open /equipment (equipment managers: Managers → Equipment)",
    aliases: ["checkout", "camera", "gear"],
    audiences: ALL
  }
];

const LEAD_IN =
  /^(where(?:'s|s| is| are)?|take me to|show me|open|go to|find|how do i (?:get to|find|open))\s+/i;

export function normalizePlaceQuery(raw: string) {
  return raw
    .toLowerCase()
    .replace(LEAD_IN, "")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/^(the|my|our)\s+/, "")
    .trim();
}

export function isMyPackageQuery(query: string) {
  const normalized = normalizePlaceQuery(query);
  return normalized === "package" || normalized === "group";
}

function placePreview(place: AssistantPlace): AssistantPlacePreview {
  return {
    id: place.id,
    title: place.label,
    href: place.href,
    hint: place.hint,
    ...(place.external ? { external: true } : {}),
    ...(place.newTab ? { newTab: true } : {})
  };
}

function scorePlace(place: AssistantPlace, query: string) {
  const label = normalizePlaceQuery(place.label);
  const aliases = place.aliases.map((alias) => normalizePlaceQuery(alias));
  if (query === place.id || query === label) {
    return 100;
  }
  if (aliases.includes(query)) {
    return 90;
  }
  if (query.length >= 4 && (label.includes(query) || aliases.some((alias) => alias.includes(query)))) {
    return 50 + Math.min(query.length, 20);
  }
  if (query.length >= 4 && label.length >= 4 && query.includes(label)) {
    return 40;
  }
  return 0;
}

function bestPlace(query: string, places: readonly AssistantPlace[]) {
  let winner: AssistantPlace | null = null;
  let best = 0;
  for (const place of places) {
    const score = scorePlace(place, query);
    if (score > best) {
      winner = place;
      best = score;
    }
  }
  return best > 0 ? winner : null;
}

export function matchAssistantPlace(query: string, audience: AssistantAudience): AssistantPlacePreview | null {
  const normalized = normalizePlaceQuery(query);
  if (!normalized) {
    return null;
  }
  const allowed = ASSISTANT_PLACES.filter((place) => place.audiences.includes(audience));
  const match = bestPlace(normalized, allowed);
  return match ? placePreview(match) : null;
}

export function findGatedAssistantPlace(query: string, audience: AssistantAudience): AssistantPlacePreview | null {
  const normalized = normalizePlaceQuery(query);
  if (!normalized) {
    return null;
  }
  const match = bestPlace(normalized, ASSISTANT_PLACES);
  if (!match || match.audiences.includes(audience)) {
    return null;
  }
  return placePreview(match);
}

export function assistantPlacePreview(input: {
  id: string;
  title: string;
  href: string;
  hint: string;
  external?: boolean;
  newTab?: boolean;
}): AssistantPlacePreview {
  return {
    id: input.id,
    title: input.title,
    href: input.href,
    hint: input.hint,
    ...(input.external ? { external: true } : {}),
    ...(input.newTab ? { newTab: true } : {})
  };
}

/**
 * The assistant's "switch my cycle" card, from the student's studentCycleChoice: only a student
 * still owing an earlier Final Cut may switch, and only to one of their choices.
 */
export function assistantCycleSwitch(
  choice: { cycleNumber: number; choices: number[] | null },
  requested: number
): { preview?: AssistantPlacePreview; error?: string; result?: unknown } {
  if (!choice.choices) {
    return { error: `You only have Cycle ${choice.cycleNumber} to work on, so there is no cycle to switch to.` };
  }
  if (!choice.choices.includes(requested)) {
    return { error: `You can switch between ${new Intl.ListFormat("en").format(choice.choices.map((n) => `Cycle ${n}`))}.` };
  }
  if (requested === choice.cycleNumber) {
    return { result: { alreadyOn: true, cycleNumber: requested } };
  }
  return {
    preview: {
      id: `cycle-switch:${requested}`,
      title: `Switch to Cycle ${requested}`,
      href: "/information",
      hint: "Your cycle tabs and the cycle card at the foot of the sidebar will show this cycle. You can switch back there anytime.",
      switchToCycle: requested
    },
    result: { found: true, name: `Cycle ${requested}` }
  };
}
