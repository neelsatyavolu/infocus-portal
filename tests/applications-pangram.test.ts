import { afterEach, describe, expect, it, vi } from "vitest";
import {
  decryptPangramLogin,
  encryptPangramLogin,
  PangramError,
  pangramPoll,
  pangramSignIn,
  pangramSubmit,
  parsePangramResult
} from "@/src/server/applications/pangram";

const login = { email: "producer@example.edu", password: "correct horse" };

// The shape web.pangram.com returned for a finished scan (Dec 2026), trimmed.
const finished = {
  prediction: "We believe that this entire text is AI.",
  ai_likelihood: 1,
  response: {
    overall: {
      stage: "STAGE_SUCCESS",
      prediction_short: "AI",
      fraction_ai: 0.9,
      fraction_ai_assisted: 0.05,
      fraction_human: 0.05,
      fraction_mixed: 0,
      headline: "AI Generated",
      windows: []
    }
  }
};

function json(status: number, body: unknown, setCookie?: string) {
  const headers = new Headers({ "Content-Type": "application/json" });
  if (setCookie) headers.append("Set-Cookie", setCookie);
  return new Response(JSON.stringify(body), { status, headers });
}

afterEach(() => vi.unstubAllGlobals());

describe("stored Pangram login", () => {
  it("round-trips and refuses the wrong secret or a tampered payload", () => {
    const payload = encryptPangramLogin(login, "secret-a");
    expect(payload).not.toContain(login.password);
    expect(decryptPangramLogin(payload, "secret-a")).toEqual(login);
    expect(decryptPangramLogin(payload, "secret-b")).toBeNull();
    expect(decryptPangramLogin(`${payload.slice(0, -2)}xx`, "secret-a")).toBeNull();
    expect(decryptPangramLogin("garbage", "secret-a")).toBeNull();
  });
});

describe("parsePangramResult", () => {
  it("reads the overall fractions and headline", () => {
    expect(parsePangramResult(finished)).toEqual({ fractionAi: 0.9, fractionAiAssisted: 0.05, fractionHuman: 0.05, headline: "AI Generated" });
  });

  it("returns null when the shape changes", () => {
    expect(parsePangramResult({ prediction: "AI" })).toBeNull();
  });
});

describe("dashboard session", () => {
  it("signs in, fetches a fresh CSRF token for the rotated session, scans and polls", async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const replies = [
      json(200, { csrfToken: "t1" }, "sessionid=anon; Path=/; HttpOnly"),
      json(200, { id: 1, email: login.email, sessionId: "s" }, "sessionid=user; Path=/; HttpOnly"),
      json(200, { csrfToken: "t2" }),
      json(202, { task_id: "task-1", status: "background_processing" }),
      json(200, { tasks: [{ task_id: "task-1", status: "processing" }] }),
      json(200, { tasks: [{ task_id: "task-1", status: "success", result: finished }] })
    ];
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      const reply = replies.shift();
      if (!reply) throw new Error("unexpected request");
      return reply;
    });

    const session = await pangramSignIn(login);
    expect(await pangramSubmit(session, "Some answer text.")).toBe("task-1");
    expect(await pangramPoll(session, "task-1")).toBeNull();
    expect(await pangramPoll(session, "task-1")).toMatchObject({ fractionAi: 0.9 });

    const headers = (index: number) => calls[index]!.init.headers as Record<string, string>;
    expect(calls[1]!.url).toBe("https://web.pangram.com/api/login/");
    expect(headers(1)["X-CSRFToken"]).toBe("t1");
    expect(headers(3)["X-CSRFToken"]).toBe("t2");
    expect(headers(3).Cookie).toBe("sessionid=user");
    expect(JSON.parse(String(calls[3]!.init.body))).toMatchObject({ insert_to_repository: false, include_plagiarism: false });
  });

  it("explains a rejected login", async () => {
    const replies = [json(200, { csrfToken: "t1" }), json(400, { error: "Invalid credentials" })];
    vi.stubGlobal("fetch", async () => replies.shift()!);
    await expect(pangramSignIn(login)).rejects.toThrow(PangramError);
  });
});
