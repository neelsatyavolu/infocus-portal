"use client";

import { useEffect, useRef, useState } from "react";
import { Upload, Video } from "lucide-react";
import { send } from "@/components/applications/api";
import { VideoRecorder } from "@/components/applications/video-recorder";
import { Alert } from "@/components/kit/alert";
import { ProgressBar } from "@/components/kit/progress";
import { StatusTag } from "@/components/kit/status-tag";
import { Button } from "@/components/ui/button";
import type { ApplicationAnswers } from "@/src/lib/applications/answers";
import type { ApplicantConfig } from "@/src/lib/applications/config";
import { formatVideoLength, VIDEO_LENGTH_GRACE_SECONDS, VIDEO_MAX_BYTES, videoExtension } from "@/src/lib/applications/video";
import { uploadFileToNas } from "@/src/lib/nas-upload-client";

type Props = {
  roundId: string;
  answers: ApplicationAnswers;
  config: ApplicantConfig;
  /** Signed playback link for the video already saved (from the server). */
  savedUrl: string | null;
  onChange: (patch: Partial<ApplicationAnswers>) => void;
};

type UploadSession = { provider: string; path: string; token: string; uploadUrl: string; expiresAt: number };

const ACCEPT = "video/mp4,video/quicktime,video/x-m4v,video/webm,.mp4,.mov,.m4v,.webm";

/** The file's length in seconds, read by the browser; null when it can't play the file. */
function readDuration(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    const done = (value: number | null) => {
      URL.revokeObjectURL(url);
      resolve(value);
    };
    video.preload = "metadata";
    video.onloadedmetadata = () => done(Number.isFinite(video.duration) ? video.duration : null);
    video.onerror = () => done(null);
    video.src = url;
  });
}

/** Section 3: a short video of themselves, recorded here or picked as a file, sent straight to InFocus Drive. */
export function VideoStep({ roundId, answers, config, savedUrl, onChange }: Props) {
  const { maxSeconds } = config.video;
  const input = useRef<HTMLInputElement>(null);
  const [localUrl, setLocalUrl] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const video = answers.video;
  const src = localUrl ?? savedUrl;

  useEffect(() => () => {
    if (localUrl) URL.revokeObjectURL(localUrl);
  }, [localUrl]);

  async function upload(file: File) {
    setProblem(null);
    if (!videoExtension(file.name)) return setProblem("Upload an .mp4, .mov, .m4v or .webm video.");
    if (file.size > VIDEO_MAX_BYTES) return setProblem("Videos can be up to 2 GB. Export a smaller file and try again.");
    const seconds = await readDuration(file);
    if (seconds === null) return setProblem("We couldn't read this video's length. Export it as an MP4 (H.264) and try again.");
    if (seconds > maxSeconds + VIDEO_LENGTH_GRACE_SECONDS)
      return setProblem(`This video is ${formatVideoLength(seconds)}. Trim it to ${formatVideoLength(maxSeconds)} or less and upload it again.`);
    await save(file, seconds);
  }

  async function save(file: File, seconds: number) {
    setProblem(null);
    setProgress(0);
    try {
      const session = await send<UploadSession>(`/api/applications/rounds/${roundId}/mine/video`, "POST", { name: file.name, size: file.size });
      await uploadFileToNas(file, session, (loaded, total) => setProgress(total ? (loaded / total) * 100 : 0));
      setLocalUrl(URL.createObjectURL(file));
      onChange({ video: { path: session.path, name: file.name.slice(0, 200), size: file.size, seconds } });
      // Only once it's uploaded: if the upload fails, the take is still there to try again.
      setRecording(false);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "The upload didn't finish. Try again.");
    } finally {
      setProgress(null);
    }
  }

  const uploading = progress !== null;

  return (
    <div className="space-y-5">
      <p className="max-w-[70ch] whitespace-pre-line text-[15px] font-medium leading-snug">{config.video.prompt}</p>
      <p className="text-sm text-muted-foreground">
        Record it here or upload a file · {formatVideoLength(maxSeconds)} or less · .mp4, .mov, .m4v or .webm · up to 2 GB
      </p>

      {recording ? (
        <VideoRecorder
          maxSeconds={maxSeconds}
          uploading={uploading}
          onUse={(file, seconds) => void save(file, seconds)}
          onCancel={() => {
            setProblem(null);
            setRecording(false);
          }}
        />
      ) : (
        <>
          {video && src ? (
            <video key={src} src={src} controls playsInline preload="metadata" className="aspect-video w-full max-w-3xl rounded-md bg-black" />
          ) : null}

          <div className="flex flex-wrap items-center gap-3">
            <input
              ref={input}
              type="file"
              accept={ACCEPT}
              className="sr-only"
              tabIndex={-1}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) void upload(file);
              }}
            />
            <Button
              type="button"
              variant={video ? "outline" : "default"}
              disabled={uploading}
              onClick={() => {
                setProblem(null);
                setRecording(true);
              }}
            >
              <Video aria-hidden />
              {video ? "Record a new video" : "Record a video"}
            </Button>
            <Button type="button" variant="outline" disabled={uploading} onClick={() => input.current?.click()}>
              <Upload aria-hidden />
              {video ? "Upload a different video" : "Upload a video"}
            </Button>
            {video && !uploading ? (
              <span className="flex min-w-0 items-center gap-2 text-sm">
                <StatusTag tone="success">Uploaded</StatusTag>
                <span className="truncate text-muted-foreground">{video.name}</span>
                <span className="font-mono tabular-nums text-muted-foreground">{formatVideoLength(video.seconds)}</span>
              </span>
            ) : null}
          </div>
        </>
      )}

      {uploading ? <ProgressBar value={progress} showValue label="Uploading" caption="Uploading. Keep this tab open." className="max-w-md" /> : null}
      {problem ? <Alert tone="warning" title="Couldn't use that video">{problem}</Alert> : null}
    </div>
  );
}
