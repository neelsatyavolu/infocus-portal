/// <reference lib="webworker" />
import { pipeline } from "@huggingface/transformers";
import { LOCAL_TRANSCRIPT_MODEL, type WhisperChunk } from "@/src/lib/local-transcript";

/**
 * Runs Whisper off the main thread. In: { audio: Float32Array } (16 kHz mono). Out:
 * { type: "model", progress } while the model downloads (once; the browser caches it), then
 * { type: "transcribing" }, then { type: "done", chunks } or { type: "error", message }.
 */

type Transcriber = (
  audio: Float32Array,
  options: Record<string, unknown>
) => Promise<{ text: string; chunks?: WhisperChunk[] }>;

type ProgressInfo = { status?: string; file?: string; loaded?: number; total?: number };

declare const self: DedicatedWorkerGlobalScope;

let transcriber: Promise<Transcriber> | null = null;

function loadTranscriber(): Promise<Transcriber> {
  // Per-file download progress, combined into one percentage.
  const files = new Map<string, { loaded: number; total: number }>();
  const progress_callback = (info: ProgressInfo) => {
    if (info.status !== "progress" || !info.file || !info.total) return;
    files.set(info.file, { loaded: info.loaded ?? 0, total: info.total });
    let loaded = 0;
    let total = 0;
    for (const file of files.values()) {
      loaded += file.loaded;
      total += file.total;
    }
    self.postMessage({ type: "model", progress: total > 0 ? loaded / total : 0 });
  };
  const gpu = "gpu" in self.navigator;
  const load = (device: "webgpu" | "wasm") =>
    pipeline("automatic-speech-recognition", LOCAL_TRANSCRIPT_MODEL, {
      device,
      dtype: device === "webgpu" ? { encoder_model: "fp32", decoder_model_merged: "q4" } : "q8",
      progress_callback
    }) as unknown as Promise<Transcriber>;
  // WebGPU is much faster; fall back to WebAssembly when the GPU can't run it.
  return gpu ? load("webgpu").catch(() => load("wasm")) : load("wasm");
}

self.onmessage = async (event: MessageEvent<{ audio: Float32Array }>) => {
  try {
    transcriber ??= loadTranscriber();
    const run = await transcriber.catch((error: unknown) => {
      transcriber = null;
      throw error;
    });
    self.postMessage({ type: "transcribing" });
    const output = await run(event.data.audio, {
      return_timestamps: true,
      chunk_length_s: 30,
      stride_length_s: 5
    });
    self.postMessage({ type: "done", chunks: output.chunks ?? [] });
  } catch (error) {
    self.postMessage({ type: "error", message: error instanceof Error ? error.message : String(error) });
  }
};
