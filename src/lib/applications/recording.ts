/**
 * Recording the applicant's video in the browser (components/applications/video-recorder.tsx).
 * MP4 with H.264 comes first because every reviewer's browser plays it; browsers that can't
 * record it (Firefox) make a WebM. "avc1.640028" is H.264 High at level 4, enough for 1080p30.
 */
const RECORDING_TYPES = [
  "video/mp4;codecs=avc1.640028,mp4a.40.2",
  "video/mp4;codecs=avc1.42E028,mp4a.40.2",
  "video/mp4;codecs=avc1.640028,opus",
  "video/webm;codecs=vp9,opus",
  "video/webm;codecs=vp8,opus",
  "video/webm",
  "video/mp4"
] as const;

/** About 70 MB for a 90-second take, so it still uploads on a slow connection. */
export const RECORDING_BITS_PER_SECOND = 6_000_000;

/** The best format this browser can record; null when it can't record video at all. */
export function pickRecordingType(isSupported: (type: string) => boolean): string | null {
  return RECORDING_TYPES.find((type) => isSupported(type)) ?? null;
}

/** The file name and plain type (no codecs) for a finished take. */
export function recordingFile(mimeType: string) {
  const mp4 = mimeType.startsWith("video/mp4");
  return mp4 ? { name: "Browser recording.mp4", type: "video/mp4" } : { name: "Browser recording.webm", type: "video/webm" };
}

/** What to tell the applicant when the camera or microphone won't open. */
export function cameraProblem(error: unknown): string {
  const name = error instanceof Error ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError")
    return "Your camera or microphone is blocked. Allow both for this site in your browser's settings, then try again.";
  if (name === "NotFoundError") return "We couldn't find a camera and microphone. Connect them and try again, or upload a video instead.";
  if (name === "NotReadableError" || name === "AbortError")
    return "Your camera or microphone didn't start. Close any other app that's using it, then try again.";
  return "This browser can't record video here. Try Chrome or Safari, or upload a video instead.";
}
