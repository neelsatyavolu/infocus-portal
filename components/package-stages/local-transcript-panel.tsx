"use client";

import { Captions, Copy, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { InlineError } from "@/components/kit/alert";
import { Disclosure } from "@/components/kit/disclosure";
import { Spinner } from "@/components/kit/spinner";
import { Button } from "@/components/ui/button";
import { useLocalTranscript, type LocalTranscriptState } from "@/components/package-stages/use-local-transcript";
import { transcriptText } from "@/src/lib/local-transcript";
import { formatTimecode } from "@/src/lib/timecode";

function percent(progress: number) {
  return `${Math.round(progress * 100)}%`;
}

function statusLine(state: LocalTranscriptState) {
  switch (state.phase) {
    case "reading":
      return state.progress == null ? "Downloading the video…" : `Downloading the video… ${percent(state.progress)}`;
    case "decoding":
      return "Reading the audio…";
    case "model":
      return `Getting the transcriber ready (first time only)… ${percent(state.progress)}`;
    case "transcribing":
      return `Transcribing ${formatTimecode(state.durationSeconds)} of audio…`;
    default:
      return null;
  }
}

/**
 * "Transcript" under a cut's player: transcribes the video on this computer (nothing is uploaded
 * or saved) and lists timed lines; clicking one jumps the player there.
 */
export function LocalTranscriptPanel({
  versionKey,
  url,
  onSeek
}: {
  versionKey: string;
  url: string;
  onSeek: (seconds: number) => void;
}) {
  const { state, transcribe } = useLocalTranscript(versionKey);
  const busy = statusLine(state);

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Transcript copied.");
    } catch {
      toast.error("Couldn't copy the transcript.");
    }
  }

  return (
    <Disclosure summary="Transcript" storageKey="package-stages:local-transcript:v1">
      {state.phase === "idle" ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-xl text-[13px] text-muted-foreground">
            Transcribes this cut on your computer, with timings. The video isn&apos;t uploaded anywhere. The first time
            downloads the transcriber (about 80 MB).
          </p>
          <Button type="button" variant="outline" onClick={() => void transcribe(url)}>
            <Captions aria-hidden />
            Transcribe
          </Button>
        </div>
      ) : busy ? (
        <p role="status" className="flex items-center gap-2 text-sm text-foreground">
          <Spinner />
          {busy}
        </p>
      ) : state.phase === "error" ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <InlineError>{state.message}</InlineError>
          <Button type="button" variant="outline" onClick={() => void transcribe(url)}>
            <RotateCcw aria-hidden />
            Try again
          </Button>
        </div>
      ) : state.phase === "done" ? (
        state.segments.length === 0 ? (
          <p className="text-sm text-muted-foreground">No speech found in this cut.</p>
        ) : (
          <div className="space-y-2">
            <div className="flex justify-end">
              <Button type="button" variant="ghost" size="sm" onClick={() => void copy(transcriptText(state.segments))}>
                <Copy aria-hidden />
                Copy
              </Button>
            </div>
            <ol className="-mx-1 max-h-96 space-y-0.5 overflow-y-auto">
              {state.segments.map((segment, index) => (
                <li key={`${segment.start}-${index}`}>
                  <button
                    type="button"
                    onClick={() => onSeek(segment.start)}
                    className="grid w-full grid-cols-[4.25rem_minmax(0,1fr)] gap-2 rounded-md px-1 py-1.5 text-left transition-colors hover:bg-[var(--ink-3)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    title="Jump to this moment"
                  >
                    <span className="pt-px font-mono-broadcast text-xs tabular-nums text-[var(--brand-green)]">
                      {formatTimecode(segment.start)}
                    </span>
                    <span className="text-sm text-foreground">{segment.text}</span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        )
      ) : null}
    </Disclosure>
  );
}
