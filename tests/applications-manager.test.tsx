import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh() {}, push() {} }), usePathname: () => "/applications/r1" }));
import { ApplicationSummary } from "@/components/applications/application-summary";
import { FactsStep } from "@/components/applications/facts-step";
import { ChoicesStep } from "@/components/applications/positions-step";
import { RolesStep } from "@/components/applications/roles-step";
import { RoundSettingsForm } from "@/components/applications/round-settings-form";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  applicationSteps,
  chosenPositions,
  cleanAnswers,
  EMPTY_ANSWERS,
  NO_SECOND_CHOICE,
  parseAnswers,
  validateForSubmit,
  type ApplicationAnswers
} from "@/src/lib/applications/answers";
import { applicantConfig, defaultConfig, parseApplicationConfig } from "@/src/lib/applications/config";
import { toPacificInput } from "@/src/lib/applications/format";
import { managerSemester, roundTemplate, schoolYearStart } from "@/src/lib/applications/templates";
import { managerMocks } from "@/src/server/applications/mock-managers";

const managerConfig = defaultConfig("manager");
const config = applicantConfig(managerConfig);
const words = (n: number) => Array.from({ length: n }, () => "word").join(" ");
const render = (node: ReactNode) => renderToStaticMarkup(<TooltipProvider>{node}</TooltipProvider>);
const noop = () => undefined;

function complete(): ApplicationAnswers {
  return {
    ...EMPTY_ANSWERS,
    grade: "10",
    years: "1st year",
    currentRole: "Reporter",
    commitments: "Soccer",
    hours: "5–10",
    skills: ["Camera"],
    firstChoice: "equipment",
    secondChoice: "livestream",
    positionAnswers: { equipment: [words(40), words(40), words(40)], livestream: [words(40), words(40), words(40)] },
    answer1: words(60),
    answer2: words(50)
  };
}

const problems = (answers: ApplicationAnswers, attested = true) => validateForSubmit(answers, config, attested);

describe("manager applications", () => {
  it("has its own steps and no video or rough cut", () => {
    expect(applicationSteps("manager").map((step) => step.key)).toEqual(["choices", "facts", "roles", "answers", "review"]);
    expect(applicationSteps("producer").map((step) => step.key)).toEqual(["facts", "answers", "video", "cut", "review"]);
    expect(problems(complete())).toEqual([]);
  });

  it("needs a first choice and a different second choice (or none)", () => {
    expect(problems({ ...complete(), firstChoice: "" }).map((p) => p.field)).toContain("firstChoice");
    expect(problems({ ...complete(), secondChoice: "" }).map((p) => p.field)).toContain("secondChoice");
    expect(problems({ ...complete(), secondChoice: "equipment" }).map((p) => p.message)).toContain("Your second choice has to be a different position.");
    const onlyOne = { ...complete(), secondChoice: NO_SECOND_CHOICE, positionAnswers: { equipment: complete().positionAnswers.equipment! } };
    expect(problems(onlyOne)).toEqual([]);
  });

  it("needs every question answered for both chosen positions, within the word limit", () => {
    const missing = { ...complete(), positionAnswers: { ...complete().positionAnswers, livestream: [words(10), "", words(10)] } };
    expect(problems(missing).map((p) => p.message)).toEqual(["Livestream Manager: answer question 2."]);
    const long = { ...complete(), positionAnswers: { ...complete().positionAnswers, equipment: [words(151), words(10), words(10)] } };
    expect(problems(long)[0]?.section).toBe("roles");
  });

  it("doesn't ask managers whether they're enrolling next year, and still needs the attestation", () => {
    expect(problems(complete()).some((p) => p.field === "enrollingNextYear")).toBe(false);
    expect(problems(complete(), false).map((p) => p.field)).toEqual(["attested"]);
  });

  it("keeps answers in choice order and cleans them", () => {
    expect(chosenPositions(complete(), config).map((p) => p.key)).toEqual(["equipment", "livestream"]);
    expect(cleanAnswers({ ...complete(), positionAnswers: { website: ["<b>Hi</b>  \n"] } }).positionAnswers.website).toEqual(["Hi"]);
    expect(parseAnswers({ firstChoice: "social" }).positionAnswers).toEqual({});
  });
});

describe("round kinds and templates", () => {
  it("reads old configs as producer rounds and keeps manager configs as managers", () => {
    expect(parseApplicationConfig({}).kind).toBe("producer");
    const stored = parseApplicationConfig({ kind: "manager", positions: managerConfig.positions.slice(0, 2) });
    expect(stored.kind).toBe("manager");
    expect(stored.positions.map((p) => p.key)).toEqual(["social", "livestream"]);
    expect(stored.rubric.map((r) => r.key)).toEqual(managerConfig.rubric.map((r) => r.key));
    expect(stored.interviewSlots).toEqual([]);
  });

  it("gives every position a pick list and an accepted decision", () => {
    expect(managerConfig.pickLists.map((list) => list.key)).toEqual(managerConfig.positions.map((p) => p.key));
    expect(managerConfig.decisions.filter((d) => d.key.startsWith("accepted_"))).toHaveLength(managerConfig.positions.length);
  });

  it("names and dates a manager round for the next semester", () => {
    const fall = roundTemplate("manager", new Date("2026-12-02T20:00:00Z"));
    expect(fall.title).toBe("2026–27 Semester 2 Manager Application");
    expect(toPacificInput(fall.dueAt.toISOString())).toBe("2027-01-07T23:59");
    const spring = roundTemplate("manager", new Date("2027-04-10T20:00:00Z"));
    expect(spring.title).toBe("2027–28 Semester 1 Manager Application");
    expect(toPacificInput(spring.dueAt.toISOString())).toBe("2027-08-25T23:59");
    expect(managerSemester(new Date("2027-01-03T20:00:00Z")).semester).toBe(2);
  });

  it("keeps a round open at least a week when the usual deadline is too close", () => {
    const late = roundTemplate("manager", new Date("2027-01-05T20:00:00Z"));
    expect(toPacificInput(late.dueAt.toISOString())).toBe("2027-01-19T23:59");
  });

  it("names and dates a producer round for next school year, interviews included", () => {
    const now = new Date("2027-11-20T20:00:00Z");
    expect(schoolYearStart(now)).toBe(2027);
    const round = roundTemplate("producer", now);
    expect(round.title).toBe("2028–29 Producer Application");
    expect(toPacificInput(round.dueAt.toISOString())).toBe("2028-02-28T23:59");
    expect(round.config.interviewSlots.every((slot) => slot.date.startsWith("2028-"))).toBe(true);
  });

  it("makes mock managers that pass (or, for the draft, fail) the same rules", () => {
    const mocks = managerMocks(managerConfig);
    for (const mock of mocks) expect(problems(mock.answers).length === 0).toBe(!mock.draft);
  });
});

describe("manager pages render", () => {
  it("shows the positions with the real deadline, then the choices", () => {
    const html = render(<ChoicesStep answers={EMPTY_ANSWERS} config={config} title="2026–27 Semester 2 Manager Application" deadline="2027-01-08T07:59:00.000Z" onChange={noop} />);
    expect(html).toContain("Equipment Manager");
    expect(html).toContain("Uploads the show to the website every Tuesday and Thursday");
    expect(html).toContain("Jan 7, 2027");
    expect(html).toContain("No second choice");
  });

  it("asks only the chosen positions' questions", () => {
    const html = render(<RolesStep answers={complete()} config={config} onChange={noop} onPickPositions={noop} />);
    expect(html).toContain("Why do you want to be Equipment Manager");
    expect(html).toContain("Why do you want to be Livestream Manager");
    expect(html).not.toContain("Why do you want to be Website Manager");
    expect(render(<RolesStep answers={EMPTY_ANSWERS} config={config} onChange={noop} onPickPositions={noop} />)).toContain("Pick your positions first");
  });

  it("asks managers only grade, year, roles and availability", () => {
    const html = render(<FactsStep answers={complete()} config={config} applicantName="Abby" onChange={noop} />);
    expect(html).toContain("Monday lunch");
    const socialOnly = { ...EMPTY_ANSWERS, firstChoice: "social", secondChoice: "website" };
    expect(render(<FactsStep answers={socialOnly} config={config} applicantName="Abby" onChange={noop} />)).not.toContain("Monday lunch");
    expect(html).not.toContain("enrolling in InFocus next year");
    for (const gone of ["Leadership experience", "Time and commitments", "highly proficient"]) expect(html).not.toContain(gone);
    const bare = { ...complete(), commitments: "", hours: "", skills: [] };
    expect(problems(bare)).toEqual([]);
  });

  it("summarizes a manager application without video or rough cut", () => {
    const html = render(<ApplicationSummary answers={complete()} config={config} />);
    expect(html).toContain("First choice");
    expect(html).toContain("Equipment Manager");
    expect(html).not.toContain("Rough-cut feedback");
    expect(html).not.toContain("Video");
  });

  it("edits positions in settings and leaves out the rough cut and interview slots", () => {
    const html = render(
      <RoundSettingsForm
        initial={{ id: "r1", updatedAt: "2026-12-02T00:00:00.000Z", title: "T", positionLabel: "Manager", intro: "", status: "DRAFT", opensAt: null, dueAt: "2027-01-08T07:59:00.000Z", allowUnsubmit: true, roughCutSource: "", config: managerConfig }}
        readOnly={false}
      />
    );
    expect(html).toContain("Add position");
    expect(html).not.toContain("Rough cut");
    expect(html).not.toContain("Interview slots");
  });
});

describe("manager review rules", () => {
  it("lets manager desks leave position lists short but not empty", async () => {
    const { picksProblems } = await import("@/src/lib/applications/desk");
    const lists = managerConfig.pickLists;
    expect(picksProblems({ website: ["a"] }, lists, 5, false)).toEqual([]);
    expect(picksProblems({}, lists, 5, false)).toEqual(["Pick at least one applicant."]);
    expect(picksProblems({ website: ["a"] }, lists, 5).length).toBeGreaterThan(0);
  });

  it("caps how many positions an applicant can store answers for", () => {
    const many = Object.fromEntries(Array.from({ length: 7 }, (_, i) => [`p${i}`, ["x"]]));
    expect(parseAnswers({ positionAnswers: many })).toEqual(EMPTY_ANSWERS);
  });

  it("counts the fallback deadline in Pacific calendar days across daylight saving", () => {
    const round = roundTemplate("producer", new Date("2027-03-02T07:30:00Z"));
    expect(toPacificInput(round.dueAt.toISOString())).toBe("2027-03-15T23:59");
  });
});

describe("manager template shape", () => {
  it("asks one short answer, three questions per position, and scores the AI read out of 100", async () => {
    const { aiScoreMax } = await import("@/src/lib/applications/config");
    expect(managerConfig.questions).toHaveLength(1);
    expect(managerConfig.questions[0]!.maxWords).toBe(100);
    expect(managerConfig.positions.map((p) => p.questions.length)).toEqual([3, 3, 3, 3]);
    expect(managerConfig.positions.filter((p) => p.asksAvailability).map((p) => p.key)).toEqual(["livestream", "equipment"]);
    expect(managerConfig.rubric.map((r) => r.key)).toEqual(["overall"]);
    expect(aiScoreMax(managerConfig)).toBe(100);
    expect(aiScoreMax(defaultConfig("producer"))).toBe(5);
    expect(problems({ ...complete(), answer1: "" }).map((p) => p.message)).toEqual(["Answer the short answer."]);
  });
});
