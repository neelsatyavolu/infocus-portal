import { useEffect, useState, type ComponentProps, type RefObject } from "react";
import { AudioLines } from "lucide-react";
import type { FollowMode } from "@/src/lib/teleprompter-align";
import type { VoiceCommandResult } from "@/src/lib/teleprompter-voice-commands";
import { cn } from "@/src/lib/utils";
import { SPEECH_MODELS, listMicrophones, type ListenerLevel, type ListenerStatus, type MicChannel } from "./teleprompter-listener";
import { RecordingSection } from "./teleprompter-recording-panel";
import { BarStatus } from "./teleprompter-run-status";
import type { AutoFollowSettings } from "./use-auto-follow";
import type { PrompterRecordingControls } from "./use-prompter-recording";

/*
 * Auto follow's pieces of run-mode chrome: the status tag in the top bar and the settings section
 * (microphone, channel, model, live level). Same literal-hex dark palette as run mode.
 */

/** The top bar's Auto toggle (F does the same). */
export function AutoFollowButton({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2BB36E] pointer-coarse:h-9",
        on ? "bg-[#2D322D] text-soft-white" : "text-[#C3CAC5] hover:bg-[#2D322D] hover:text-soft-white"
      )}
      onClick={onToggle}
      aria-pressed={on}
      title="Follow the anchor's voice (F)"
    >
      <AudioLines className="h-4 w-4" aria-hidden />
      <span className="max-sm:sr-only">Auto</span>
    </button>
  );
}

const MODE_TAGS: Record<FollowMode | "paused", { label: string; tone: ComponentProps<typeof BarStatus>["tone"] }> = {
  follow: { label: "Following", tone: "success" },
  paused: { label: "Paused", tone: "warning" },
  hold: { label: "Holding", tone: "neutral" },
  package: { label: "Package", tone: "neutral" },
  search: { label: "Searching", tone: "warning" }
};

export function AutoFollowTag({
  status,
  mode,
  command
}: {
  status: ListenerStatus | null;
  mode: FollowMode | "paused" | null;
  /** The last voice command, shown in place of the mode for a few seconds. */
  command: VoiceCommandResult | null;
}) {
  if (command && status?.phase === "listening") {
    if ("waiting" in command) {
      return (
        <BarStatus tone="success" title={`Heard: ${command.heard}`}>
          Listening<span className="max-sm:sr-only"> for a command</span>…
        </BarStatus>
      );
    }
    return command.ok ? (
      <BarStatus tone="success" title="Voice command">
        ✓ {command.label}
      </BarStatus>
    ) : (
      <BarStatus tone="warning" title={`Heard: ${command.heard}`}>
        Didn&apos;t catch that
      </BarStatus>
    );
  }
  if (!status || status.phase === "starting") {
    return <BarStatus tone="neutral">Starting</BarStatus>;
  }
  if (status.phase === "loading") {
    const percent = status.progress === null ? "" : ` ${Math.round(status.progress * 100)}%`;
    return <BarStatus tone="neutral">Loading{percent}</BarStatus>;
  }
  if (status.phase === "error") {
    return (
      <BarStatus tone="danger" title={status.message}>
        Auto failed
      </BarStatus>
    );
  }
  const tag = MODE_TAGS[mode ?? "follow"];
  return <BarStatus tone={tag.tone}>{tag.label}</BarStatus>;
}

const READY_MS = 1200;

/**
 * Covers run mode while Auto starts (mic permission, the first model download), so nobody starts
 * reading before it can follow. Flashes "Ready" when it's listening. A startup failure stays up
 * until closed; a failure mid-show never covers the script (the top-bar tag reports it).
 */
export function AutoFollowOverlay({ status, onCancel }: { status: ListenerStatus | null; onCancel: () => void }) {
  const phase = status?.phase ?? "starting";
  const [listened, setListened] = useState(false);
  const [showReady, setShowReady] = useState(false);
  if (phase === "listening" && !listened) {
    setListened(true);
    setShowReady(true);
  }
  useEffect(() => {
    if (!showReady) return;
    const timer = window.setTimeout(() => setShowReady(false), READY_MS);
    return () => window.clearTimeout(timer);
  }, [showReady]);

  const startingUp = phase === "starting" || phase === "loading";
  const failed = status?.phase === "error" && !listened;
  if (!startingUp && !failed && !showReady) {
    return null;
  }

  const progress = status?.phase === "loading" ? status.progress : null;
  let heading = "Don't start yet";
  let detail = "Starting the microphone. If Chrome asks, click Allow.";
  if (status?.phase === "loading") {
    detail =
      progress === null
        ? "Loading the speech model."
        : `Downloading the speech model: ${Math.round(progress * 100)}%. Only the first time on this computer.`;
  } else if (status?.phase === "error") {
    heading = "Auto couldn't start";
    detail = status.message;
  } else if (!startingUp) {
    heading = "Ready";
    detail = "Start reading.";
  }

  return (
    <div
      role="alertdialog"
      aria-live="assertive"
      aria-label={heading}
      className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-6 bg-[#0F110F]/95 px-8 text-center text-soft-white"
    >
      <p
        className={cn(
          "text-[clamp(2.5rem,8vw,6rem)] font-semibold leading-none",
          failed ? "text-[#FF7A8A]" : startingUp ? "text-[#F2A516]" : "text-[#2BB36E]"
        )}
      >
        {heading}
      </p>
      <p className="max-w-2xl text-[clamp(1rem,2.4vw,1.6rem)] leading-snug text-[#C3CAC5]">{detail}</p>
      {status?.phase === "loading" ? (
        <div className="h-3 w-full max-w-xl overflow-hidden rounded-full bg-[#2D322D]" aria-hidden>
          <div
            className={cn("h-full bg-[#F2A516]", progress === null ? "w-1/3 animate-pulse" : "w-full transition-[translate] duration-[420ms] ease-[var(--unfold)]")}
            style={progress === null ? undefined : { translate: `${Math.round(progress * 100) - 100}%` }}
          />
        </div>
      ) : null}
      {startingUp || failed ? (
        <button
          type="button"
          onClick={onCancel}
          className="mt-2 inline-flex h-control items-center rounded-md bg-[#232723] px-4 text-sm font-medium text-soft-white transition-colors hover:bg-[#2D322D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2BB36E]"
        >
          {failed ? "Close, scroll by hand" : "Cancel, scroll by hand"}
        </button>
      ) : null}
    </div>
  );
}

const LABEL_CLASS = "text-[13px] font-medium text-[#C3CAC5]";
const SELECT_CLASS =
  "mt-1.5 h-8 w-full min-w-0 rounded-md bg-[#2D322D] px-2 text-[13px] text-soft-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2BB36E] pointer-coarse:h-10";
const METER_FLOOR_DB = -70;

function meterPercent(db: number) {
  return Math.min(100, Math.max(0, ((db - METER_FLOOR_DB) / -METER_FLOOR_DB) * 100));
}

/** Live input level with the speech threshold marked; green while it hears someone talking. */
function LevelMeter({ levelRef }: { levelRef: RefObject<ListenerLevel | null> }) {
  const [level, setLevel] = useState<ListenerLevel | null>(null);
  useEffect(() => {
    const timer = window.setInterval(() => setLevel(levelRef.current), 100);
    return () => window.clearInterval(timer);
  }, [levelRef]);

  return (
    <div className="mt-3">
      <div className="relative h-2 overflow-hidden rounded-full bg-[#2D322D]" aria-hidden>
        <div
          className={cn("size-full transition-[translate] duration-100", level?.speaking ? "bg-[#2BB36E]" : "bg-[#6b736e]")}
          style={{ translate: `${(level ? meterPercent(level.db) : 0) - 100}%` }}
        />
        {level ? <div className="absolute inset-y-0 w-px bg-soft-white" style={{ left: `${meterPercent(level.thresholdDb)}%` }} /> : null}
      </div>
      {level?.clipping ? (
        <p className="mt-1 text-xs text-[#F2A516]">Too loud: the sound is distorting. Turn down the board&apos;s output to this computer.</p>
      ) : (
        <p className="mt-1 text-xs text-[#C3CAC5]">{level ? (level.speaking ? "Hearing speech" : "Quiet") : "Not listening"}</p>
      )}
    </div>
  );
}

function statusLine(status: ListenerStatus | null, enabled: boolean) {
  if (!enabled || !status) return "Off. Press F or Auto to start.";
  if (status.phase === "starting") return "Starting the microphone…";
  if (status.phase === "loading") {
    return status.progress === null
      ? "Loading the speech model…"
      : `Downloading the speech model: ${Math.round(status.progress * 100)}%. Only the first time.`;
  }
  if (status.phase === "error") return status.message;
  return `Listening (${status.engine}).`;
}

export function AutoFollowSettingsSection({
  enabled,
  settings,
  onChange,
  status,
  levelRef,
  recording
}: {
  enabled: boolean;
  settings: AutoFollowSettings;
  onChange: (update: (current: AutoFollowSettings) => AutoFollowSettings) => void;
  status: ListenerStatus | null;
  levelRef: RefObject<ListenerLevel | null>;
  recording: PrompterRecordingControls;
}) {
  const [mics, setMics] = useState<Array<{ id: string; label: string }>>([]);
  const listening = status?.phase === "listening";

  // Names show up once Chrome has microphone permission, so look again when listening starts.
  useEffect(() => {
    let active = true;
    const refresh = () => {
      listMicrophones()
        .then((found) => {
          if (active) setMics(found);
        })
        .catch(() => undefined);
    };
    refresh();
    navigator.mediaDevices?.addEventListener?.("devicechange", refresh);
    return () => {
      active = false;
      navigator.mediaDevices?.removeEventListener?.("devicechange", refresh);
    };
  }, [listening]);

  return (
    <div className="px-4 pb-4 pt-2">
      <p className={LABEL_CLASS}>Auto follow</p>
      <p className={cn("mt-1.5 text-xs leading-snug", status?.phase === "error" && enabled ? "text-[#FF7A8A]" : "text-[#C3CAC5]")}>
        {statusLine(status, enabled)}
      </p>
      <label className="mt-3 block">
        <span className={LABEL_CLASS}>Microphone</span>
        <select
          className={SELECT_CLASS}
          value={settings.deviceId}
          onChange={(event) => onChange((current) => ({ ...current, deviceId: event.target.value }))}
        >
          <option value="">System default</option>
          {mics.map((mic) => (
            <option key={mic.id} value={mic.id}>
              {mic.label}
            </option>
          ))}
        </select>
      </label>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <label className="block min-w-0">
          <span className={LABEL_CLASS}>Channel</span>
          <select
            className={SELECT_CLASS}
            value={settings.channel}
            onChange={(event) => onChange((current) => ({ ...current, channel: event.target.value as MicChannel }))}
          >
            <option value="mix">Both</option>
            <option value="left">Input 1</option>
            <option value="right">Input 2</option>
          </select>
        </label>
        <label className="block min-w-0">
          <span className={LABEL_CLASS}>Model</span>
          <select
            className={SELECT_CLASS}
            value={settings.model}
            onChange={(event) => onChange((current) => ({ ...current, model: event.target.value === "accurate" ? "accurate" : "fast" }))}
          >
            {Object.entries(SPEECH_MODELS).map(([choice, model]) => (
              <option key={choice} value={choice}>
                {model.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="mt-3 block">
        <span className={LABEL_CLASS}>Second microphone</span>
        <select
          className={SELECT_CLASS}
          value={settings.secondDeviceId}
          onChange={(event) => onChange((current) => ({ ...current, secondDeviceId: event.target.value }))}
        >
          <option value="">None</option>
          {mics
            .filter((mic) => mic.id !== settings.deviceId)
            .map((mic) => (
              <option key={mic.id} value={mic.id}>
                {mic.label}
              </option>
            ))}
        </select>
      </label>
      {enabled ? <LevelMeter levelRef={levelRef} /> : null}
      <p className="mt-2 text-xs leading-snug text-[#C3CAC5]">
        Click a word to follow from there. Any key or arrow takes over by hand.
      </p>
      <p className="mt-2 text-xs leading-snug text-[#C3CAC5]">
        Voice: say <span className="text-soft-white">“Teleprompter, …”</span> go to the top · go to the second announcement · go
        to A3 / the closing · go to spirit week · next · back · line back · pause · resume · undo
      </p>
      <RecordingSection recording={recording} />
    </div>
  );
}
