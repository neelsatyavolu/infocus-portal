"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  LOCAL_TRANSCRIPT_MAX_BYTES,
  LOCAL_TRANSCRIPT_SAMPLE_RATE,
  mixToMono,
  segmentsFromChunks,
  type LocalTranscriptSegment,
  type WhisperChunk
} from "@/src/lib/local-transcript";

export type LocalTranscriptState =
  | { phase: "idle" }
  | { phase: "reading"; progress: number | null }
  | { phase: "decoding" }
  | { phase: "model"; progress: number }
  | { phase: "transcribing"; durationSeconds: number }
  | { phase: "done"; segments: LocalTranscriptSegment[] }
  | { phase: "error"; message: string };

type WorkerMessage =
  | { type: "model"; progress: number }
  | { type: "transcribing" }
  | { type: "done"; chunks: WhisperChunk[] }
  | { type: "error"; message: string };

const TOO_BIG = "This video is too big to transcribe in the browser.";
const UNREADABLE = "This browser couldn't read the video's audio. Try Chrome, or Open review's Transcript tab.";

/** Downloads the video, reporting progress when the size is known. */
async function readVideo(url: string, onProgress: (progress: number | null) => void): Promise<ArrayBuffer> {
  const response = await fetch(url);
  if (!response.ok || !response.body) throw new Error("Couldn't download the video. Try again.");
  const total = Number(response.headers.get("content-length")) || 0;
  if (total > LOCAL_TRANSCRIPT_MAX_BYTES) throw new Error(TOO_BIG);
  const reader = response.body.getReader();
  const parts: Uint8Array[] = [];
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    loaded += value.byteLength;
    if (loaded > LOCAL_TRANSCRIPT_MAX_BYTES) {
      await reader.cancel();
      throw new Error(TOO_BIG);
    }
    onProgress(total > 0 ? loaded / total : null);
  }
  const bytes = new Uint8Array(loaded);
  let offset = 0;
  for (const part of parts) {
    bytes.set(part, offset);
    offset += part.byteLength;
  }
  return bytes.buffer;
}

/** The video's soundtrack as 16 kHz mono (decodeAudioData resamples to the context's rate). */
async function decodeAudio(buffer: ArrayBuffer): Promise<Float32Array> {
  const context = new OfflineAudioContext(1, 1, LOCAL_TRANSCRIPT_SAMPLE_RATE);
  const decoded = await context.decodeAudioData(buffer).catch(() => {
    throw new Error(UNREADABLE);
  });
  const channels = Array.from({ length: decoded.numberOfChannels }, (_, index) => decoded.getChannelData(index));
  return mixToMono(channels);
}

/**
 * Transcribes one video on this computer: download, decode the audio, run Whisper in a worker.
 * The result lives for the page's life (per video version); nothing is uploaded or saved.
 */
export function useLocalTranscript(versionKey: string) {
  const [states, setStates] = useState<Record<string, LocalTranscriptState>>({});
  const workerRef = useRef<Worker | null>(null);
  // One run at a time: the worker has one message handler.
  const busyRef = useRef(false);

  useEffect(
    () => () => {
      workerRef.current?.terminate();
      workerRef.current = null;
    },
    []
  );

  const transcribe = useCallback(async (url: string) => {
    if (busyRef.current) return;
    busyRef.current = true;
    const key = versionKey;
    const set = (next: LocalTranscriptState) => setStates((current) => ({ ...current, [key]: next }));
    try {
      set({ phase: "reading", progress: 0 });
      const buffer = await readVideo(url, (progress) => set({ phase: "reading", progress }));
      set({ phase: "decoding" });
      const audio = await decodeAudio(buffer);
      const durationSeconds = audio.length / LOCAL_TRANSCRIPT_SAMPLE_RATE;

      workerRef.current ??= new Worker(new URL("./local-transcribe.worker.ts", import.meta.url), { type: "module" });
      const worker = workerRef.current;
      const chunks = await new Promise<WhisperChunk[]>((resolve, reject) => {
        worker.onmessage = (event: MessageEvent<WorkerMessage>) => {
          const message = event.data;
          if (message.type === "model") set({ phase: "model", progress: message.progress });
          else if (message.type === "transcribing") set({ phase: "transcribing", durationSeconds });
          else if (message.type === "done") resolve(message.chunks);
          else reject(new Error("Transcription failed on this computer. Try again."));
        };
        worker.onerror = () => reject(new Error("Transcription failed on this computer. Try again."));
        worker.postMessage({ audio }, [audio.buffer]);
      });
      set({ phase: "done", segments: segmentsFromChunks(chunks) });
    } catch (error) {
      set({ phase: "error", message: error instanceof Error ? error.message : "Transcription failed. Try again." });
    } finally {
      busyRef.current = false;
    }
  }, [versionKey]);

  return { state: states[versionKey] ?? ({ phase: "idle" } as LocalTranscriptState), transcribe };
}
