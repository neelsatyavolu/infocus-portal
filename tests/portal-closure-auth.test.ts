import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ session: vi.fn(), roles: {} as Record<string, string | null> }));

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("@/src/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/src/lib/auth-edge", () => ({ parseAppSessionToken: mocks.session }));
vi.mock("@/src/lib/platform-admin", async (original) => ({
  ...(await original<typeof import("@/src/lib/platform-admin")>()),
  getPlatformRoleForEmail: async (email: string) => mocks.roles[email] ?? null
}));

import { handleRouteError } from "@/src/lib/api-errors";
import { requireUserId } from "@/src/lib/auth";

const signInAs = (email: string | null) => mocks.session.mockResolvedValue(email ? { userId: email, email } : null);
const answer = () => requireUserId().then(() => null, handleRouteError);

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2027-01-04T18:00:00Z") });
  mocks.roles = { "producer@example.edu": "ASSOCIATE_PRODUCER" };
});
afterEach(() => vi.useRealTimers());

describe("requireUserId while the Portal is closed", () => {
  it("answers a student's API call with the closed notice", async () => {
    signInAs("student@example.edu");
    const response = await answer();
    expect(response?.status).toBe(403);
    const { error } = await response!.json();
    expect(error.message).toMatch(/closed until Thursday, January 7/);
    expect(error.details).toMatchObject({ code: "PORTAL_CLOSED", reopensAt: "2027-01-07T17:00:00.000Z" });
  });

  it("sends a student's page to /maintenance", async () => {
    signInAs("student@example.edu");
    await expect(requireUserId()).rejects.toMatchObject({ digest: expect.stringContaining(";/maintenance;") });
  });

  it("lets producers in, and students into what stays open", async () => {
    signInAs("producer@example.edu");
    await expect(requireUserId()).resolves.toBe("producer@example.edu");
    signInAs("student@example.edu");
    await expect(requireUserId({ whileClosed: true })).resolves.toBe("student@example.edu");
  });

  it("still asks signed-out people to sign in", async () => {
    signInAs(null);
    expect((await answer())?.status).toBe(401);
  });

  it("lets students back in when the Portal reopens", async () => {
    vi.setSystemTime(new Date("2027-01-07T17:00:00Z"));
    signInAs("student@example.edu");
    await expect(requireUserId()).resolves.toBe("student@example.edu");
  });
});
