import { describe, expect, it } from "vitest";
import type { Writable } from "node:stream";
// Patched by patches/@opennextjs+aws+*.patch: the Worker's response writer must apply backpressure.
import wrapper from "@opennextjs/aws/overrides/wrappers/cloudflare-node.js";

type StreamCreator = {
  writeHeaders(prelude: { statusCode: number; cookies: string[]; headers: Record<string, string> }): Writable;
};

/** Runs the wrapper with a handler that only opens the response stream, and hands back both ends. */
async function openResponse() {
  let writable!: Writable;
  const handler = async (_event: unknown, options: { streamCreator: StreamCreator }) => {
    writable = options.streamCreator.writeHeaders({ statusCode: 200, cookies: [], headers: {} });
  };
  const converter = { convertFrom: async () => ({}) };
  const run = await wrapper.wrapper(handler as never, converter as never);
  const response = (await run(
    new Request("https://portal.example.edu/zip"),
    {},
    { waitUntil: () => undefined },
    new AbortController().signal
  )) as Response;
  return { writable, reader: response.body!.getReader() };
}

function write(writable: Writable, bytes: number) {
  let done = false;
  writable.write(new Uint8Array(bytes), () => {
    done = true;
  });
  return () => done;
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("OpenNext Cloudflare response writer", () => {
  it("acknowledges writes at once while the queue has room", async () => {
    const { writable } = await openResponse();
    const written = write(writable, 64 * 1024);
    await tick();
    expect(written()).toBe(true);
  });

  it("holds a write that fills the queue until the client reads", async () => {
    const { writable, reader } = await openResponse();
    const written = write(writable, 2 * 1024 * 1024);
    await tick();
    expect(written()).toBe(false);

    await reader.read();
    await tick();
    expect(written()).toBe(true);
  });

  it("releases a held write with an error when the client goes away", async () => {
    const { writable, reader } = await openResponse();
    let error: unknown = null;
    writable.on("error", (e) => {
      error = e;
    });
    write(writable, 2 * 1024 * 1024);
    await tick();
    await reader.cancel(new Error("client gone"));
    await tick();
    expect(error).toBeInstanceOf(Error);
  });
});
