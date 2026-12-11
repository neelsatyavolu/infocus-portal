import { formatTimecode } from "@/src/lib/timecode";

/**
 * In-browser transcription (Whisper through Transformers.js, in a Web Worker): the video's audio
 * is decoded and transcribed on the viewer's own computer, and nothing is uploaded or saved.
 */

/** English Whisper base: about 80 MB to download once, then cached by the browser. */
export const LOCAL_TRANSCRIPT_MODEL = "Xenova/whisper-base.en";
/** Whisper hears 16 kHz mono. */
export const LOCAL_TRANSCRIPT_SAMPLE_RATE = 16_000;
/** Bigger files would not fit in browser memory while decoding. */
export const LOCAL_TRANSCRIPT_MAX_BYTES = 1.5 * 1024 ** 3;

export type LocalTranscriptSegment = { start: number; end: number | null; text: string };
export type WhisperChunk = { timestamp: [number | null, number | null]; text: string };

/** Whisper's timed chunks as transcript lines: trimmed, empty and non-speech chunks dropped. */
export function segmentsFromChunks(chunks: readonly WhisperChunk[]): LocalTranscriptSegment[] {
  const segments: LocalTranscriptSegment[] = [];
  for (const chunk of chunks) {
    const text = chunk.text.trim();
    // Whisper marks silence and music as [BLANK_AUDIO], (music) and the like.
    if (!text || /^[[(][^\])]*[\])]$/.test(text)) continue;
    const previous = segments.at(-1);
    const start = chunk.timestamp[0] ?? previous?.end ?? previous?.start ?? 0;
    segments.push({ start: Math.max(0, start), end: chunk.timestamp[1], text });
  }
  return segments;
}

/** The transcript as plain text, one "[0:12] words" line per segment. */
export function transcriptText(segments: readonly LocalTranscriptSegment[]) {
  return segments.map((segment) => `[${formatTimecode(segment.start)}] ${segment.text}`).join("\n");
}

/** Interleaved channels to one mono track (the average of the channels). */
export function mixToMono(channels: readonly Float32Array[]): Float32Array {
  if (channels.length === 1) return channels[0]!;
  const length = channels[0]?.length ?? 0;
  const mono = new Float32Array(length);
  for (const channel of channels) {
    for (let index = 0; index < length; index += 1) {
      mono[index]! += (channel[index] ?? 0) / channels.length;
    }
  }
  return mono;
}
