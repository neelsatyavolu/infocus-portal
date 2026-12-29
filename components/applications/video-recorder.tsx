"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, RotateCcw, Square, Video } from "lucide-react";
import { Alert } from "@/components/kit/alert";
import { Button } from "@/components/ui/button";
import { cameraProblem, pickRecordingType, RECORDING_BITS_PER_SECOND, recordingFile } from "@/src/lib/applications/recording";
import { formatVideoLength } from "@/src/lib/applications/video";

type Take = { file: File; url: string; seconds: number };
type Phase = "starting" | "ready" | "countdown" | "recording" | "take" | "blocked";

type Props = {
  maxSeconds: number;
  /** The chosen take is uploading. */
  uploading: boolean;
  /** The length is measured while recording: browsers often leave it out of the file. */
  onUse: (file: File, seconds: number) => void;
  onCancel: () => void;
};

const COUNTDOWN_FROM = 3;

function stopStream(stream: MediaStream) {
  stream.getTracks().forEach((track) => track.stop());
}

async function openCamera() {
  if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) throw new Error("Recording isn't supported");
  return navigator.mediaDevices.getUserMedia({
    video: { width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30, max: 30 }, facingMode: "user" },
    audio: true
  });
}

/** Record, watch and retake a video with the camera. Nothing uploads until "Use this take". */
export function VideoRecorder({ maxSeconds, uploading, onUse, onCancel }: Props) {
  const [phase, setPhase] = useState<Phase>("starting");
  // Each attempt opens the camera again; it's off while a finished take plays back.
  const [attempt, setAttempt] = useState(0);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [count, setCount] = useState(COUNTDOWN_FROM);
  const [elapsed, setElapsed] = useState(0);
  const [take, setTake] = useState<Take | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const preview = useRef<HTMLVideoElement>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const startedAt = useRef(0);

  useEffect(() => {
    let live = true;
    let opened: MediaStream | null = null;
    openCamera()
      .then((next) => {
        if (!live) return stopStream(next);
        opened = next;
        setStream(next);
        setPhase("ready");
      })
      .catch((error: unknown) => {
        if (!live) return;
        setProblem(cameraProblem(error));
        setPhase("blocked");
      });
    return () => {
      live = false;
      // Leaving mid-recording drops the take.
      if (recorder.current) recorder.current.onstop = null;
      recorder.current = null;
      if (opened) stopStream(opened);
    };
  }, [attempt]);

  useEffect(() => {
    if (preview.current) preview.current.srcObject = stream;
  }, [stream]);

  useEffect(() => () => {
    if (take) URL.revokeObjectURL(take.url);
  }, [take]);

  const record = useCallback(() => {
    if (!stream) return;
    const fail = () => {
      stopStream(stream);
      setStream(null);
      setProblem("The recording didn't work. Try again, or upload a video instead.");
      setPhase("blocked");
    };
    try {
      const mimeType = pickRecordingType((type) => MediaRecorder.isTypeSupported(type));
      const next = new MediaRecorder(stream, { ...(mimeType ? { mimeType } : {}), videoBitsPerSecond: RECORDING_BITS_PER_SECOND });
      const chunks: Blob[] = [];
      next.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data);
      };
      next.onstop = () => {
        const seconds = Math.min((performance.now() - startedAt.current) / 1000, maxSeconds);
        recorder.current = null;
        if (!chunks.length) return fail();
        stopStream(stream);
        setStream(null);
        const { name, type } = recordingFile(next.mimeType || chunks[0]!.type);
        const file = new File(chunks, name, { type });
        setTake({ file, seconds, url: URL.createObjectURL(file) });
        setPhase("take");
      };
      startedAt.current = performance.now();
      next.start(1000);
      recorder.current = next;
      setElapsed(0);
      setPhase("recording");
    } catch {
      fail();
    }
  }, [stream, maxSeconds]);

  const stop = useCallback(() => {
    if (recorder.current?.state === "recording") recorder.current.stop();
  }, []);

  useEffect(() => {
    if (phase !== "countdown") return;
    const timer = setTimeout(() => (count > 1 ? setCount(count - 1) : record()), 1000);
    return () => clearTimeout(timer);
  }, [phase, count, record]);

  useEffect(() => {
    if (phase !== "recording") return;
    const timer = setInterval(() => {
      const seconds = (performance.now() - startedAt.current) / 1000;
      setElapsed(Math.min(seconds, maxSeconds));
      if (seconds >= maxSeconds) stop();
    }, 100);
    return () => clearInterval(timer);
  }, [phase, maxSeconds, stop]);

  const unsaved = phase === "recording" || phase === "take";
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  function openAgain() {
    setTake(null);
    setProblem(null);
    setPhase("starting");
    setAttempt((value) => value + 1);
  }

  function startCountdown() {
    setCount(COUNTDOWN_FROM);
    setPhase("countdown");
  }

  if (phase === "blocked") {
    return (
      <div className="space-y-3">
        <Alert tone="warning" title="Couldn't record">{problem}</Alert>
        <div className="flex flex-wrap gap-3">
          <Button type="button" onClick={openAgain}>Try again</Button>
          <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="relative aspect-video w-full max-w-3xl overflow-hidden rounded-md bg-black">
        {take ? (
          <video key={take.url} src={take.url} controls playsInline className="h-full w-full" aria-label="Your take" />
        ) : (
          <video ref={preview} autoPlay muted playsInline className="h-full w-full -scale-x-100" aria-label="Camera preview" />
        )}
        {phase === "starting" ? (
          <p role="status" className="absolute inset-0 grid place-items-center p-4 text-center text-sm text-[var(--soft-white)]">
            Starting your camera. Allow the camera and microphone if your browser asks.
          </p>
        ) : null}
        {phase === "countdown" ? (
          <p role="status" className="absolute inset-0 grid place-items-center bg-black/40 font-mono text-7xl tabular-nums text-[var(--soft-white)]">{count}</p>
        ) : null}
        {phase === "recording" ? (
          <p className="absolute left-3 top-3 flex items-center gap-2 rounded bg-black/70 px-2 py-1 font-mono text-sm tabular-nums text-[var(--soft-white)]">
            <span className="rec-dot rec-dot-red" aria-hidden />
            <span className="sr-only">Recording</span>
            {/* Whole seconds only: rounding up would show the limit early. */}
            {formatVideoLength(Math.floor(elapsed))} / {formatVideoLength(maxSeconds)}
          </p>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {phase === "recording" ? (
          <Button type="button" onClick={stop}>
            <Square aria-hidden />
            Stop recording
          </Button>
        ) : take ? (
          <>
            <Button type="button" disabled={uploading} onClick={() => onUse(take.file, take.seconds)}>
              <Check aria-hidden />
              Use this take
            </Button>
            <Button type="button" variant="outline" disabled={uploading} onClick={openAgain}>
              <RotateCcw aria-hidden />
              Retake
            </Button>
          </>
        ) : (
          <Button type="button" disabled={phase !== "ready"} onClick={startCountdown}>
            <Video aria-hidden />
            Start recording
          </Button>
        )}
        <Button type="button" variant="outline" disabled={uploading} onClick={onCancel}>Cancel</Button>
        {take ? <span className="font-mono text-sm tabular-nums text-muted-foreground">{formatVideoLength(take.seconds)}</span> : null}
      </div>
      <p className="text-sm text-muted-foreground">
        {take
          ? "Watch it back with sound. This take isn't saved until you press Use this take, and Retake deletes it."
          : `Recording stops by itself at ${formatVideoLength(maxSeconds)}. The preview is mirrored; your video won't be.`}
      </p>
    </div>
  );
}
