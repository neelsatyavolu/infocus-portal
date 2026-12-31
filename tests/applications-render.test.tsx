import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh() {}, push() {} }), usePathname: () => "/applications/manage/r1" }));
import { AnswersStep } from "@/components/applications/answers-step";
import { ApplicantsWorkspace } from "@/components/applications/applicants-workspace";
import { ApplicationSummary } from "@/components/applications/application-summary";
import { CutStep } from "@/components/applications/cut-step";
import { FactsStep } from "@/components/applications/facts-step";
import { InterviewSchedule } from "@/components/applications/interview-schedule";
import { MyPicks } from "@/components/applications/my-picks";
import { RoundSettingsForm } from "@/components/applications/round-settings-form";
import { VideoRecorder } from "@/components/applications/video-recorder";
import { VideoStep } from "@/components/applications/video-step";
import { TooltipProvider } from "@/components/ui/tooltip";
import { EMPTY_ANSWERS } from "@/src/lib/applications/answers";
import { applicantConfig, DEFAULT_APPLICATION_CONFIG } from "@/src/lib/applications/config";
import { numberedSlots } from "@/src/lib/applications/interviews";
import { createTypingRecorder } from "@/src/lib/applications/typing-log";
import { summarizeTyping } from "@/src/lib/applications/typing-summary";
import type { ApplicationDetail, RoundOverview } from "@/src/server/applications/review";

// The applications shell provides TooltipProvider (IconButton needs it); render the same way.
const render = (node: ReactNode) => renderToStaticMarkup(<TooltipProvider>{node}</TooltipProvider>);
const config = applicantConfig(DEFAULT_APPLICATION_CONFIG);
const answers = {
  ...EMPTY_ANSWERS,
  grade: "11",
  answer1: "A plan",
  cutNotes: [{ id: "n1", t: 65, category: "Audio", text: "Music too loud" }]
};

describe("applications pages render", () => {
  it("renders the student steps and summary", () => {
    const noop = () => undefined;
    expect(render(<FactsStep answers={answers} config={config} applicantName="Abby" onChange={noop} />)).toContain("Skills");
    expect(render(<AnswersStep answers={answers} config={config} onChange={noop} />)).toContain("Question 1");
    const answersHtml = render(<AnswersStep answers={answers} config={config} onChange={noop} />);
    expect(answersHtml).toContain("Question 3");
    expect(answersHtml).toContain("zero-AI policy");
    expect(render(<AnswersStep answers={answers} config={{ ...config, aiPolicy: "" }} onChange={noop} />)).not.toContain("AI policy");
    expect(answersHtml).not.toContain("pasting is turned off");
    expect(render(<AnswersStep answers={answers} config={config} typing={createTypingRecorder()} onChange={noop} />)).toContain("pasting is turned off");
    const cut = render(<CutStep roundId="r1" hasRoughCut answers={answers} config={config} onChange={noop} />);
    expect(cut).toContain("Continue the review");
    expect(cut).toContain("1 note");
    expect(cut).not.toContain("Air decision");
    expect(render(<CutStep roundId="r1" hasRoughCut answers={{ ...answers, cutReviewDone: true }} config={config} onChange={noop} />)).toContain("Air decision");
    const summary = render(<ApplicationSummary answers={answers} config={config} />);
    expect(summary).not.toContain("Role preferences");
  });

  it("offers recording or uploading the video", () => {
    const noop = () => undefined;
    const empty = render(<VideoStep roundId="r1" answers={answers} config={config} savedUrl={null} onChange={noop} />);
    expect(empty).toContain("Record a video");
    expect(empty).toContain("Upload a video");
    const video = { path: "p", name: "me.mp4", size: 1, seconds: 14 };
    expect(render(<VideoStep roundId="r1" answers={{ ...answers, video }} config={config} savedUrl="https://x.test/v.mp4" onChange={noop} />)).toContain("Record a new video");
    expect(render(<VideoRecorder maxSeconds={90} uploading={false} onUse={noop} onCancel={noop} />)).toContain("Recording stops by itself at 1:30");
  });

  it("renders the pick lists", () => {
    const html = render(
      <MyPicks
        roundId="r1"
        lists={DEFAULT_APPLICATION_CONFIG.pickLists}
        applicants={[{ id: "a1", name: "Abby Mock", isMock: true, ai: null }]}
        initialPicks={{ ep: ["a1"] }}
        initialReasons={{ a1: "Strong plan" }}
        submittedAt={null}
      />
    );
    expect(html).toContain("pick 2 for Executive Producer and 3 for Associate Producer");
    expect(html).toContain("Strong plan");
  });

  it("renders round settings", () => {
    const html = render(
      <RoundSettingsForm
        readOnly={false}
        initial={{ id: "r1", updatedAt: "2026-11-13T00:00:00.000Z", title: "T", positionLabel: "EP", intro: "", status: "DRAFT", opensAt: null, dueAt: "2027-03-01T07:59:00.000Z", allowUnsubmit: true, roughCutSource: "", config: DEFAULT_APPLICATION_CONFIG }}
      />
    );
    expect(html).toContain("Answer key");
  });

  it("renders the reviewer workspace with the sidebar and transcript section", () => {
    const voter = { id: "u1", name: "Pat" };
    const tally = { counts: {}, winner: null, needed: 1, cast: 0 };
    const overview: RoundOverview = {
      round: { id: "r1", title: "T", positionLabel: "EP", status: "DRAFT", opensAt: null, dueAt: "2027-03-01T07:59:00.000Z", releaseAt: null, released: false, kind: "producer", closed: false },
      decisions: DEFAULT_APPLICATION_CONFIG.decisions,
      interviewSlots: numberedSlots(DEFAULT_APPLICATION_CONFIG.interviewSlots),
      rubric: DEFAULT_APPLICATION_CONFIG.rubric,
      voters: [voter],
      viewer: { userId: "u1", canManage: true, isVoter: true },
      myPicks: null,
      pickLists: DEFAULT_APPLICATION_CONFIG.pickLists,
      seesOthers: false,
      rankers: [],
      applications: [
        { id: "a1", name: "Abby Mock", isMock: true, status: "SUBMITTED", submittedAt: "2026-11-12T00:00:00.000Z", updatedAt: "2026-11-12T00:00:00.000Z", grade: "11", choices: [], notes: 0, picks: null, ai: null, tally, myVote: null, decisionKey: null, interviewSlot: "s1", extensionUntil: null }
      ]
    };
    const detail: ApplicationDetail = {
      round: { id: "r1", title: "T", positionLabel: "EP", dueAt: "2027-03-01T07:59:00.000Z", releaseAt: null, roughCutUrl: null, roughCutSource: "" },
      config: DEFAULT_APPLICATION_CONFIG,
      viewer: { userId: "u1", canManage: true, isVoter: true },
      application: { id: "a1", name: "Abby Mock", email: null, isMock: true, status: "SUBMITTED", submittedAt: "2026-11-12T00:00:00.000Z", version: 1, answers, videoUrl: null, extensionUntil: null, extensionNote: null, decisionKey: null, decisionMessage: null },
      notes: [{ id: "t1", kind: "TRANSCRIPT", text: "Formal interview\nQ: Why?", createdAt: "2026-11-12T00:00:00.000Z", authorId: "u1", author: "Pat" }],
      votes: { voters: [voter], byVoter: {}, tally },
      ai: null,
      aiDetection: {
        answer1: { hash: "h", words: 140, fractionAi: 0.82, fractionAiAssisted: 0.05, fractionHuman: 0.13, headline: "AI Generated", checkedAt: "2026-11-12T00:00:00.000Z" }
      },
      typing: { answer1: summarizeTyping([{ session: "session-one", from: 0, start: Date.UTC(2026, 10, 11), events: [[0, 0, "b", 500, 0, 0], [900, 0, "t", 6, 0, 6]] }], 0, "A plan") },
      interview: { answers: [{ key: "why", question: "Why producer?", summary: "Wants to help first-year reporters." }, { key: null, question: "Favorite camera?", summary: "The FX3." }], model: "m", at: "2026-11-12T00:00:00.000Z" },
      overviewNote: "Strong, a few issues",
      interviewSlot: "Thu, Mar 4 · Slot 1",
      feedbackGrades: { grades: [{ userId: "u1", name: "Pat", score: 82, at: "2026-11-12T00:00:00.000Z" }], average: 82, mine: 82 }
    };
    const schedule = render(<InterviewSchedule overview={overview} />);
    expect(schedule).toContain("Interview schedule");
    expect(schedule).toContain("Thu, Mar 4");
    expect(schedule).toContain("Slot 14");
    expect(schedule).toContain("Everyone scheduled");
    const html = render(<ApplicantsWorkspace overview={overview} detail={detail} showDetailOnPhone />);
    expect(html).toContain("Interview transcripts");
    expect(html).toContain("Formal interview");
    expect(html).toContain('aria-current="page"');
    expect(html).toContain("Interview questions");
    expect(html).toContain("Wants to help first-year reporters.");
    expect(html).toContain("Other questions asked");
    expect(html).toContain("Feedback quality");
    expect(html).not.toContain("Applicant settings");
    expect(html).toContain("Your quick take");
    expect(html).toContain("Interview Thu, Mar 4 · Slot 1");
    expect(html).toContain("Strong, a few issues");
    expect(html).toContain("82% AI");
    expect(html).toContain("Check typing");
    expect(html).toContain("Tried to paste or drop text 1 time");
    expect(html).toContain("Check AI writing");
  });
});
