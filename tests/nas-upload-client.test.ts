import { afterEach, describe, expect, it, vi } from "vitest";
import {
  nasChunkSize,
  nasServiceUrl,
  nasShouldChunk,
  NAS_CHUNK_SIZE,
  NAS_CHUNK_STALL_MS,
  NAS_CHUNK_THRESHOLD,
  sendXhr
} from "@/src/lib/nas-upload-client";

type Listener = (event: { lengthComputable: boolean; loaded: number; total: number }) => void;

/** Minimal XMLHttpRequest stand-in: tests drive progress and completion by hand. */
class FakeXhr {
  static last: FakeXhr | null = null;
  status = 0;
  responseText = "";
  timeout = 0;
  withCredentials = false;
  aborted = false;
  private listeners = new Map<string, Array<() => void>>();
  private uploadListeners = new Map<string, Listener[]>();
  upload = {
    addEventListener: (type: string, fn: Listener) => {
      this.uploadListeners.set(type, [...(this.uploadListeners.get(type) ?? []), fn]);
    }
  };
  constructor() {
    FakeXhr.last = this;
  }
  open() {}
  setRequestHeader() {}
  send() {}
  addEventListener(type: string, fn: () => void) {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), fn]);
  }
  abort() {
    this.aborted = true;
    this.fire("abort");
  }
  progress(loaded: number, total: number) {
    for (const fn of this.uploadListeners.get("progress") ?? []) fn({ lengthComputable: true, loaded, total });
  }
  bodySent() {
    for (const fn of this.uploadListeners.get("load") ?? []) fn({ lengthComputable: true, loaded: 0, total: 0 });
  }
  finish(status: number) {
    this.status = status;
    this.fire("load");
  }
  private fire(type: string) {
    for (const fn of this.listeners.get(type) ?? []) fn();
  }
}

describe("NAS upload client", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("builds service chunk URLs from the minted upload URL", () => {
    const base = "https://drive.infocusportal.com/api/service/upload";
    expect(nasServiceUrl(base, "init")).toBe("https://drive.infocusportal.com/api/service/upload/init");
    expect(nasServiceUrl(base, "chunk", { upload_id: "abc", index: "2", token: "tok" })).toBe(
      "https://drive.infocusportal.com/api/service/upload/chunk?upload_id=abc&index=2&token=tok"
    );
    expect(nasServiceUrl(base, "complete")).toBe("https://drive.infocusportal.com/api/service/upload/complete");
  });

  it("chunks files at 8 MiB and above", () => {
    expect(nasShouldChunk(NAS_CHUNK_THRESHOLD - 1)).toBe(false);
    expect(nasShouldChunk(NAS_CHUNK_THRESHOLD)).toBe(true);
  });

  it("splits a file over all four streams, in whole MiB up to 16 MiB", () => {
    const mib = 1024 * 1024;
    expect(nasChunkSize(8 * mib)).toBe(2 * mib);
    expect(nasChunkSize(40 * mib)).toBe(10 * mib);
    expect(nasChunkSize(41 * mib)).toBe(11 * mib);
    expect(nasChunkSize(30 * 1024 * mib)).toBe(NAS_CHUNK_SIZE);
    expect(NAS_CHUNK_SIZE).toBe(16 * mib);
  });

  it("aborts a chunk whose body stops moving, so the retry runs", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("XMLHttpRequest", FakeXhr);
    const result = sendXhr("PUT", "https://drive.example.edu/x", null, {
      timeoutMs: 30 * 60 * 1000,
      stallMs: NAS_CHUNK_STALL_MS
    });
    const outcome = result.then(
      () => "resolved",
      (error: Error) => error.message
    );
    const xhr = FakeXhr.last!;
    xhr.progress(1000, 10_000);
    await vi.advanceTimersByTimeAsync(NAS_CHUNK_STALL_MS - 1000);
    xhr.progress(2000, 10_000);
    await vi.advanceTimersByTimeAsync(NAS_CHUNK_STALL_MS - 1000);
    expect(xhr.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(2000);
    expect(xhr.aborted).toBe(true);
    expect(await outcome).toMatch(/stalled/i);
  });

  it("does not abort while Drive writes a chunk whose body is fully sent", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("XMLHttpRequest", FakeXhr);
    const result = sendXhr("PUT", "https://drive.example.edu/x", null, {
      timeoutMs: 30 * 60 * 1000,
      stallMs: NAS_CHUNK_STALL_MS
    });
    const xhr = FakeXhr.last!;
    xhr.progress(10_000, 10_000);
    xhr.bodySent();
    await vi.advanceTimersByTimeAsync(NAS_CHUNK_STALL_MS * 3);
    expect(xhr.aborted).toBe(false);
    xhr.finish(200);
    await expect(result).resolves.toBe("");
  });
});
