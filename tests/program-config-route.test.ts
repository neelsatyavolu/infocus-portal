import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_GRADING_POLICY } from "@/src/lib/policy/grading-policy";
import { DEFAULT_MEETING_POLICY } from "@/src/lib/policy/meeting-policy";
import { parseProgramConfig, type ProgramConfig } from "@/src/lib/program-config";

const mocks = vi.hoisted(() => ({
  requireUserId: vi.fn(),
  syncUserProfile: vi.fn(),
  getPlatformAccess: vi.fn(),
  getProgramConfig: vi.fn(),
  updateProgramConfig: vi.fn(),
  applyMeetingPolicyChange: vi.fn(),
  syncSchoolCalendar: vi.fn(),
  applySchoolYears: vi.fn(),
  limitByKey: vi.fn()
}));
vi.mock("@/src/lib/auth", () => ({ requireUserId: mocks.requireUserId, syncUserProfile: mocks.syncUserProfile }));
vi.mock("@/src/lib/platform-admin", () => ({ getPlatformAccess: mocks.getPlatformAccess }));
vi.mock("@/src/lib/rate-limit", () => ({ getRequestKey: () => "key", limitByKey: mocks.limitByKey }));
vi.mock("@/src/server/program-settings", () => ({
  getProgramConfig: mocks.getProgramConfig,
  updateProgramConfig: mocks.updateProgramConfig
}));
vi.mock("@/src/server/meetings-policy-change", () => ({ applyMeetingPolicyChange: mocks.applyMeetingPolicyChange }));
vi.mock("@/src/server/school-calendar-sync", () => ({
  syncSchoolCalendar: mocks.syncSchoolCalendar,
  applySchoolYears: mocks.applySchoolYears
}));
import { PATCH } from "@/app/api/platform/program-config/route";

const send = (body: unknown) =>
  PATCH(
    new Request("https://infocus.test/api/platform/program-config", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    })
  );

let stored: ProgramConfig;

describe("PATCH /api/platform/program-config (class rules)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    stored = parseProgramConfig({});
    mocks.requireUserId.mockResolvedValue("user");
    mocks.syncUserProfile.mockResolvedValue({ id: "user", email: "exec@example.edu" });
    mocks.getPlatformAccess.mockResolvedValue({ canManageAccounts: false, isExecutiveProducer: true, isAdviser: false });
    mocks.limitByKey.mockReturnValue({ allowed: true });
    mocks.getProgramConfig.mockImplementation(() => Promise.resolve(stored));
    mocks.updateProgramConfig.mockImplementation((patch: Partial<ProgramConfig>) => {
      stored = parseProgramConfig({ ...stored, ...patch });
      return Promise.resolve(stored);
    });
  });

  it("saves grading rules and returns the new config", async () => {
    const grading = { ...DEFAULT_GRADING_POLICY, weights: { packages: 50, participation: 40, portfolio: 10 } };
    const response = await send({ grading });
    expect(response.status).toBe(200);
    expect(mocks.updateProgramConfig).toHaveBeenCalledWith({ grading });
    expect((await response.json()).data.grading.weights).toEqual({ packages: 50, participation: 40, portfolio: 10 });
    expect(mocks.applyMeetingPolicyChange).not.toHaveBeenCalled();
  });

  it("refuses weights that don't add up to 100%", async () => {
    const response = await send({ grading: { ...DEFAULT_GRADING_POLICY, weights: { packages: 50, participation: 35, portfolio: 10 } } });
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error.message).toBe("Grade weights must add up to 100%.");
    expect(mocks.updateProgramConfig).not.toHaveBeenCalled();
  });

  it("names the bad field in plain words", async () => {
    const response = await send({
      grading: { ...DEFAULT_GRADING_POLICY, late: { ...DEFAULT_GRADING_POLICY.late, latePenaltyPercent: 120 } }
    });
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error.message).toBe("Late penalty: must be 100 or less.");
    expect(body.error.details.fields).toEqual([{ path: "grading.late.latePenaltyPercent", message: "Must be 100 or less." }]);
  });

  it("moves upcoming producer meetings after the meeting schedule changes", async () => {
    const meetings = { weekdays: [1, 3], time: "20:00", durationMinutes: 45 };
    const response = await send({ meetings });
    expect(response.status).toBe(200);
    expect(mocks.updateProgramConfig).toHaveBeenCalledWith({ meetings });
    expect(mocks.applyMeetingPolicyChange).toHaveBeenCalledWith(DEFAULT_MEETING_POLICY, meetings);
  });

  it("refuses a meeting time that isn't HH:MM", async () => {
    const response = await send({ meetings: { weekdays: [1], time: "9pm", durationMinutes: 60 } });
    expect(response.status).toBe(400);
    expect((await response.json()).error.details.fields[0].path).toBe("meetings.time");
    expect(mocks.applyMeetingPolicyChange).not.toHaveBeenCalled();
  });

  it("saves events and points at the bad row", async () => {
    const ok = await send({ events: { spiritWeek: { days: [{ date: "2027-10-04", theme: "Pajamas" }] }, interviewDays: [] } });
    expect(ok.status).toBe(200);
    expect(stored.events.spiritWeek.days).toEqual([{ date: "2027-10-04", theme: "Pajamas" }]);

    const bad = await send({ events: { interviewDays: [{ date: "2027-03-01", count: 4 }, { date: "2027-03-02", count: 0 }] } });
    expect(bad.status).toBe(400);
    expect((await bad.json()).error.message).toBe("Interview slots (row 2): must be 1 or more.");
  });

  it("takes one setting at a time and still sets the class period", async () => {
    expect((await send({ grading: DEFAULT_GRADING_POLICY, meetings: DEFAULT_MEETING_POLICY })).status).toBe(400);
    expect((await send([])).status).toBe(400);
    expect((await send({ classPeriod: 3 })).status).toBe(200);
    expect(mocks.updateProgramConfig).toHaveBeenCalledWith({ classPeriod: 3 });
    expect(mocks.syncSchoolCalendar).toHaveBeenCalled();
    expect((await send({ classPeriod: 12 })).status).toBe(400);
  });

  it("refuses associate producers and rate-limited callers", async () => {
    mocks.getPlatformAccess.mockResolvedValue({ canManageAccounts: false, isExecutiveProducer: false, isAdviser: false });
    expect((await send({ grading: DEFAULT_GRADING_POLICY })).status).toBe(403);
    mocks.getPlatformAccess.mockResolvedValue({ canManageAccounts: false, isExecutiveProducer: false, isAdviser: true });
    mocks.limitByKey.mockReturnValue({ allowed: false });
    expect((await send({ grading: DEFAULT_GRADING_POLICY })).status).toBe(429);
    expect(mocks.updateProgramConfig).not.toHaveBeenCalled();
  });
});

describe("PATCH /api/platform/program-config (Slack invite)", () => {
  const invite = "https://join.slack.com/t/example/shared_invite/zt-abc";

  beforeEach(() => {
    vi.clearAllMocks();
    stored = parseProgramConfig({});
    mocks.requireUserId.mockResolvedValue("user");
    mocks.syncUserProfile.mockResolvedValue({ id: "user", email: "exec@example.edu" });
    mocks.getPlatformAccess.mockResolvedValue({ canManageAccounts: false, isExecutiveProducer: true, isAdviser: false });
    mocks.limitByKey.mockReturnValue({ allowed: true });
    mocks.updateProgramConfig.mockImplementation((patch: Partial<ProgramConfig>) => {
      stored = parseProgramConfig({ ...stored, ...patch });
      return Promise.resolve(stored);
    });
  });

  it("lets an executive producer set and remove the link", async () => {
    const response = await send({ slackInviteUrl: ` ${invite} ` });
    expect(response.status).toBe(200);
    expect((await response.json()).data.slackInviteUrl).toBe(invite);

    const removed = await send({ slackInviteUrl: null });
    expect((await removed.json()).data.slackInviteUrl).toBeNull();
    expect(mocks.syncSchoolCalendar).not.toHaveBeenCalled();
  });

  it.each([
    "http://join.slack.com/t/example",
    "https://slack.com.example.com/t/example",
    "https://notslack.com/t/example",
    "https://join.slack.com@example.com/",
    "javascript:alert(1)",
    "",
    42
  ])("refuses %s", async (slackInviteUrl) => {
    const response = await send({ slackInviteUrl });
    expect(response.status).toBe(400);
    expect(mocks.updateProgramConfig).not.toHaveBeenCalled();
  });

  it("refuses anyone below executive producer", async () => {
    mocks.getPlatformAccess.mockResolvedValue({ canManageAccounts: false, isExecutiveProducer: false, isAdviser: false });
    const response = await send({ slackInviteUrl: invite });
    expect(response.status).toBe(403);
    expect(mocks.updateProgramConfig).not.toHaveBeenCalled();
  });
});
