import { z } from "zod";
import { handleRouteError } from "@/src/lib/api-errors";
import { requireUserId, syncUserProfile } from "@/src/lib/auth";
import { fail, ok } from "@/src/lib/http";
import { getPlatformAccess } from "@/src/lib/platform-admin";
import { eventsPolicySchema } from "@/src/lib/policy/events-policy";
import { gradingPolicySchema } from "@/src/lib/policy/grading-policy";
import { meetingPolicySchema } from "@/src/lib/policy/meeting-policy";
import { policyErrorSummary, policyFieldErrors } from "@/src/lib/policy/policy-errors";
import { MAX_CLASS_PERIOD, MIN_CLASS_PERIOD, orderSchoolYears, schoolYearSchema } from "@/src/lib/program-config";
import { getRequestKey, limitByKey } from "@/src/lib/rate-limit";
import { slackInviteUrlSchema } from "@/src/lib/slack-invite";
import { applyMeetingPolicyChange } from "@/src/server/meetings-policy-change";
import { getProgramConfig, updateProgramConfig } from "@/src/server/program-settings";
import { applySchoolYears, syncSchoolCalendar } from "@/src/server/school-calendar-sync";

const payloadSchema = z.object({
  schoolYears: z.array(schoolYearSchema).min(1).max(12)
});

const periodSchema = z.object({
  classPeriod: z.number().int().min(MIN_CLASS_PERIOD).max(MAX_CLASS_PERIOD)
});

const slackInviteSchema = z.object({ slackInviteUrl: slackInviteUrlSchema.nullable() });

/** Admin → Configuration is for executive producers, the adviser and super admin. */
async function requireConfigAccess() {
  const userId = await requireUserId();
  const user = await syncUserProfile(userId);
  const access = await getPlatformAccess(user.email);
  if (!access.canManageAccounts && !access.isExecutiveProducer && !access.isAdviser) {
    throw new Error("FORBIDDEN");
  }
}

export async function GET() {
  try {
    await requireConfigAccess();
    return ok(await getProgramConfig());
  } catch (error) {
    return handleRouteError(error);
  }
}

export async function PUT(request: Request) {
  try {
    await requireConfigAccess();

    const rate = limitByKey(getRequestKey(request, "platform:program-config:write"), { max: 20, windowMs: 60_000 });
    if (!rate.allowed) {
      throw new Error("TOO_MANY_REQUESTS");
    }

    const payload = payloadSchema.safeParse(await request.json());
    if (!payload.success) {
      return fail(payload.error.issues[0]?.message ?? "Check the school year dates.", 400);
    }

    let schoolYears;
    try {
      // Saving a year confirms it, including one the Portal read from Paly's calendar.
      schoolYears = orderSchoolYears(payload.data.schoolYears.map((year) => ({ ...year, source: "manual" as const })));
    } catch {
      return fail("Two school years overlap. Each year must start after the one before it ends.", 400);
    }

    const config = await updateProgramConfig({ schoolYears });
    await applySchoolYears(schoolYears);
    return ok(config);
  } catch (error) {
    return handleRouteError(error);
  }
}

/** The class rules Admin → Class rules saves, one group per request. */
const POLICY_SCHEMAS = {
  grading: gradingPolicySchema,
  meetings: meetingPolicySchema,
  events: eventsPolicySchema
} as const;

type PolicyKey = keyof typeof POLICY_SCHEMAS;

const POLICY_KEYS = Object.keys(POLICY_SCHEMAS) as PolicyKey[];

/** Saves one class-rules group. A bad value answers 400 with every bad field (details.fields). */
async function savePolicy(key: PolicyKey, value: unknown) {
  const parsed = POLICY_SCHEMAS[key].safeParse(value);
  if (!parsed.success) {
    const fields = policyFieldErrors(parsed.error.issues, key);
    return fail(policyErrorSummary(fields, "Check the values and try again."), 400, { fields });
  }

  const previous = key === "meetings" ? (await getProgramConfig()).meetings : null;
  const config = await updateProgramConfig({ [key]: parsed.data });
  // Upcoming Producer Meetings and the Google Calendar series follow the new days, time and length.
  if (previous) await applyMeetingPolicyChange(previous, config.meetings);
  return ok(config);
}

/**
 * Changes one part of the config. `{ classPeriod }` sets InFocus's class period, then re-reads
 * Paly's calendar for it: class times, no-class days and the breaks after its finals (producer
 * meetings skip those) all follow the new period. `{ grading }`, `{ meetings }` or `{ events }`
 * saves that group of class rules (Admin → Class rules). `{ slackInviteUrl }` sets the class Slack
 * invite (null removes it). Send one key per request.
 */
export async function PATCH(request: Request) {
  try {
    await requireConfigAccess();

    const rate = limitByKey(getRequestKey(request, "platform:program-config:write"), { max: 20, windowMs: 60_000 });
    if (!rate.allowed) {
      throw new Error("TOO_MANY_REQUESTS");
    }

    const body: unknown = await request.json().catch(() => null);
    const keys = body && typeof body === "object" && !Array.isArray(body) ? Object.keys(body) : [];
    if (keys.length !== 1) {
      return fail("Send one setting at a time.", 400);
    }

    const [key] = keys;
    if ((POLICY_KEYS as string[]).includes(key)) {
      return await savePolicy(key as PolicyKey, (body as Record<string, unknown>)[key]);
    }

    if (key === "slackInviteUrl") {
      const invite = slackInviteSchema.safeParse(body);
      if (!invite.success) {
        return fail("Paste a Slack invite link, like https://join.slack.com/t/…", 400);
      }
      return ok(await updateProgramConfig(invite.data));
    }

    const payload = periodSchema.safeParse(body);
    if (!payload.success) {
      return fail(`Pick a period from ${MIN_CLASS_PERIOD} to ${MAX_CLASS_PERIOD}.`, 400);
    }

    await updateProgramConfig({ classPeriod: payload.data.classPeriod });
    await syncSchoolCalendar();
    return ok(await getProgramConfig());
  } catch (error) {
    return handleRouteError(error);
  }
}
