import type { CSSProperties } from "react";
import type { WrappedVisual } from "@/src/lib/wrapped-slides";

/** Most items drawn in one picture; past that the last one reads "+N". */
const FRAME_CAP = 12;
const DOT_CAP = 72;
const LINE_CAP = 5;
const FILM_FRAMES = 8;
const METER_BARS = 16;

const at = (i: number) => ({ "--i": i }) as CSSProperties;

/** Widths that look hand-written but never change between renders. */
function lineWidth(i: number) {
  return 48 + ((i * 37 + 11) % 44);
}

function Frames({ count, mark }: { count: number; mark?: "rec" | "check" }) {
  const overflow = count > FRAME_CAP;
  const shown = overflow ? FRAME_CAP - 1 : count;
  return (
    <div className="wr-v-frames">
      {Array.from({ length: shown }, (_, i) => (
        <div key={i} className="wr-v-frame" style={at(i)}>
          {mark === "check" ? (
            <svg viewBox="0 0 24 24" className="wr-v-check" aria-hidden="true">
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          ) : null}
          {mark === "rec" && i === shown - 1 && !overflow ? <span className="wr-v-rec" /> : null}
        </div>
      ))}
      {overflow ? (
        <div className="wr-v-frame wr-v-more" style={at(shown)}>
          +{count - shown}
        </div>
      ) : null}
    </div>
  );
}

function Film({ count }: { count: number }) {
  const labels = Array.from({ length: FILM_FRAMES }, (_, i) => String((i % Math.max(count, 1)) + 1).padStart(2, "0"));
  // Two copies side by side; sliding one full copy loops without a seam.
  return (
    <div className="wr-v-film">
      <div className="wr-v-film-track">
        {[...labels, ...labels].map((label, i) => (
          <div key={i} className="wr-v-film-frame">
            V{label}
          </div>
        ))}
      </div>
    </div>
  );
}

function Lines({ count }: { count: number }) {
  return (
    <div className="wr-v-lines">
      {Array.from({ length: Math.min(count, LINE_CAP) }, (_, i) => (
        <div key={i} className="wr-v-line" style={at(i)}>
          <span className="wr-v-line-dot" />
          <span className="wr-v-line-bar" style={{ width: `${lineWidth(i)}%` }} />
        </div>
      ))}
    </div>
  );
}

function Meters() {
  return (
    <div className="wr-v-meters">
      <span className="wr-v-live">
        <span className="wr-v-live-dot" />
        LIVE
      </span>
      <div className="wr-v-meter-row">
        {Array.from({ length: METER_BARS }, (_, i) => (
          <span
            key={i}
            className={`wr-v-meter ${i % 5 === 2 ? "wr-v-meter-hot" : ""}`}
            style={{ ...at(i), "--h": 0.3 + ((i * 29) % 60) / 100, "--t": `${700 + ((i * 173) % 600)}ms` } as CSSProperties}
          />
        ))}
      </div>
    </div>
  );
}

function Dots({ count }: { count: number }) {
  const shown = Math.min(count, DOT_CAP);
  const columns = 12;
  return (
    <div className="wr-v-dots">
      {Array.from({ length: shown }, (_, i) => (
        // Diagonal wave: each dot waits for its row plus its column.
        <span key={i} className="wr-v-dot" style={at(Math.floor(i / columns) + (i % columns))} />
      ))}
    </div>
  );
}

/** The picture above a number slide's number. Sits in the layout, never behind the words. */
export function WrappedVisualView({ visual, compact }: { visual: WrappedVisual; compact: boolean }) {
  return (
    <div className={`wr-visual ${compact ? "wr-visual-compact" : ""}`} aria-hidden="true">
      {visual.kind === "frames" ? <Frames count={visual.count} mark={visual.mark} /> : null}
      {visual.kind === "film" ? <Film count={visual.count} /> : null}
      {visual.kind === "lines" ? <Lines count={visual.count} /> : null}
      {visual.kind === "meters" ? <Meters /> : null}
      {visual.kind === "dots" ? <Dots count={visual.count} /> : null}
    </div>
  );
}
