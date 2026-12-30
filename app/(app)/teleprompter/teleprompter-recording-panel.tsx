import { useEffect, useState } from "react";
import { cn } from "@/src/lib/utils";
import { BarStatus } from "./teleprompter-run-status";
import type { PrompterRecordingControls, RecordingState } from "./use-prompter-recording";

/*
 * "Record for tuning" in run mode: the REC tag in the top bar (so the anchors can see it's on)
 * and the start/stop control in Settings. Same literal-hex dark palette as run mode.
 */

const BUTTON_CLASS =
  "inline-flex h-8 items-center rounded-md bg-[#2D322D] px-3 text-[13px] font-medium text-soft-white transition-colors hover:bg-[#3A403A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2BB36E] disabled:pointer-events-none disabled:opacity-50 pointer-coarse:h-10";

function clock(ms: number) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** Re-renders every second while recording, for the clock. */
function useElapsed(state: RecordingState) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (state.phase !== "recording") return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [state.phase]);
  return state.phase === "recording" ? clock(now - state.startedAt) : "";
}

/** Top bar: the Record Red dot, "Rec" and the clock while recording. */
export function RecordingTag({ state }: { state: RecordingState }) {
  const elapsed = useElapsed(state);
  if (state.phase === "recording") {
    return (
      <span
        className="inline-flex shrink-0 items-center gap-1.5 text-[13px] font-medium leading-none text-soft-white"
        title="Recording for tuning Auto follow (Settings)"
      >
        <span className="rec-dot rec-dot-red" aria-hidden />
        Rec <span className="font-mono-broadcast tabular-nums">{elapsed}</span>
      </span>
    );
  }
  if (state.phase === "saving") {
    return (
      <BarStatus tone="neutral">Saving {Math.round(state.progress * 100)}%</BarStatus>
    );
  }
  return null;
}

function statusText(state: RecordingState, canStart: boolean, elapsed: string) {
  if (state.phase === "recording") return `Recording ${elapsed}. Stop to save it.`;
  if (state.phase === "saving") return `Saving to InFocus Drive: ${Math.round(state.progress * 100)}%`;
  if (state.phase === "saved") return `Saved to InFocus Drive: ${state.folder}`;
  if (state.phase === "failed") return `${state.message} Save it before recording again.`;
  return canStart ? "Off." : "Turn Auto on to record.";
}

/** Settings: start and stop by hand; saves to InFocus Drive on stop. */
export function RecordingSection({ recording }: { recording: PrompterRecordingControls }) {
  const { state, canStart } = recording;
  const elapsed = useElapsed(state);
  const recordingNow = state.phase === "recording";

  return (
    <div className="mt-6">
      <p className="text-[13px] font-medium text-[#C3CAC5]">Record for tuning</p>
      <p className="mt-1.5 text-xs leading-snug text-[#C3CAC5]">
        Records what Auto hears and what it understood, and saves it to InFocus Drive so we can see where it slips. Tell the
        anchors before you start.
      </p>
      <p className={cn("mt-1.5 text-xs leading-snug", state.phase === "failed" ? "text-[#FF7A8A]" : "text-soft-white")} role="status">
        {statusText(state, canStart, elapsed)}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        {recordingNow ? (
          <button type="button" className={BUTTON_CLASS} onClick={recording.stop}>
            Stop and save
          </button>
        ) : (
          <button type="button" className={BUTTON_CLASS} onClick={recording.start} disabled={!canStart}>
            Start recording
          </button>
        )}
        {state.phase === "failed" ? (
          <>
            <button type="button" className={BUTTON_CLASS} onClick={recording.retry}>
              Try again
            </button>
            <button type="button" className={BUTTON_CLASS} onClick={recording.download}>
              Save to this computer
            </button>
            <button type="button" className={BUTTON_CLASS} onClick={recording.discard}>
              Discard
            </button>
          </>
        ) : null}
      </div>
    </div>
  );
}
