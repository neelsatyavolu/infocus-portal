import { afterEach, describe, expect, it, vi } from "vitest";
import { buildGraph } from "@/components/review/use-audio-meter";

// Minimal Web Audio stand-ins that enforce the spec rules a real browser enforces.
class FakeNode {
  connections: Array<[FakeNode, number | undefined]> = [];
  constructor(_context: unknown, readonly options: Record<string, unknown> = {}) {}
  connect(target: FakeNode, output?: number) {
    this.connections.push([target, output]);
    return target;
  }
}
class FakeSplitter extends FakeNode {
  constructor(context: unknown, options: Record<string, unknown> = {}) {
    super(context, options);
    // A ChannelSplitterNode only allows "discrete" interpretation and "explicit" mode.
    if (options.channelInterpretation && options.channelInterpretation !== "discrete") throw new DOMException("bad", "InvalidStateError");
    if (options.channelCountMode && options.channelCountMode !== "explicit") throw new DOMException("bad", "InvalidStateError");
  }
}
class FakeAnalyser extends FakeNode {}
class FakeGain extends FakeNode {}
class FakeContext {
  static sources = 0;
  destination = new FakeNode(this);
  close = vi.fn(async () => {});
  resume = vi.fn(async () => {});
  createMediaElementSource() {
    FakeContext.sources += 1;
    return new FakeNode(this);
  }
}

describe("audio meter graph", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("builds without breaking splitter rules and taps both channels", () => {
    vi.stubGlobal("AudioContext", FakeContext);
    vi.stubGlobal("GainNode", FakeGain);
    vi.stubGlobal("ChannelSplitterNode", FakeSplitter);
    vi.stubGlobal("AnalyserNode", FakeAnalyser);
    const video = { addEventListener: vi.fn() } as unknown as HTMLVideoElement;
    const graph = buildGraph(video);
    expect(graph.taps.left).toBeInstanceOf(FakeAnalyser);
    expect(graph.taps.right).toBeInstanceOf(FakeAnalyser);
    expect(graph.taps.left).not.toBe(graph.taps.right);
  });

  it("never takes the video if a node fails to build", () => {
    class BrokenAnalyser extends FakeNode {
      constructor() {
        super(null);
        throw new Error("nope");
      }
    }
    FakeContext.sources = 0;
    vi.stubGlobal("AudioContext", FakeContext);
    vi.stubGlobal("GainNode", FakeGain);
    vi.stubGlobal("ChannelSplitterNode", FakeSplitter);
    vi.stubGlobal("AnalyserNode", BrokenAnalyser);
    expect(() => buildGraph({ addEventListener: vi.fn() } as unknown as HTMLVideoElement)).toThrow("nope");
    expect(FakeContext.sources).toBe(0);
  });
});
