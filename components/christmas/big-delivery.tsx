import { useState, type CSSProperties } from "react";
import { BigSleighArt } from "./big-delivery-art";
import "./big-delivery.css";

/**
 * Santa's big delivery, the rare big visitor (christmas-goodies.tsx): night falls over the page,
 * the northern lights ripple in under a rising full moon, a gold title appears, and Santa's full
 * team (eight reindeer and Rudolph, nose lighting the way) sweeps across the window on a long arc,
 * trailing glitter, while fireworks go off. The goodies drop catchable presents from the sack as
 * it passes overhead (deliverySackX). Never clickable itself; the presents are their own sprites.
 */

/** How long the whole scene lasts. */
export const DELIVERY_MS = 15_000;
/** When the sleigh comes in, and how long it takes to cross. Match --bd-flight-* in big-delivery.css. */
export const FLIGHT_START_MS = 1_800;
export const FLIGHT_MS = 10_000;

/**
 * Where the sack is across the window (0 left edge, 1 right edge) at each point of the flight.
 * The same stops as @keyframes xm-bd-flight, which moves linearly between them.
 */
const SACK_PATH: readonly (readonly [number, number])[] = [
  [0, -0.6],
  [0.25, 0.12],
  [0.5, 0.38],
  [0.75, 0.64],
  [1, 1.05]
];

/** The sack's x (share of the window width) at `share` of the flight. */
export function deliverySackX(share: number): number {
  const t = Math.min(Math.max(share, 0), 1);
  for (let i = 1; i < SACK_PATH.length; i += 1) {
    const [t1, x1] = SACK_PATH[i];
    const [t0, x0] = SACK_PATH[i - 1];
    if (t <= t1) return x0 + ((t - t0) / (t1 - t0)) * (x1 - x0);
  }
  return SACK_PATH[SACK_PATH.length - 1][1];
}

const STAR_COUNT = 60;
const TRAIL_COUNT = 40;
const TRAIL_STEP_MS = 60;
const RAY_COUNT = 18;

/** [left %, top %, starts at ms, color] for each firework. */
const FIREWORKS: readonly (readonly [number, number, number, string])[] = [
  [22, 26, 4_400, "#F2C14E"],
  [74, 18, 6_100, "#FF4D5E"],
  [48, 12, 7_800, "#5BE39A"],
  [86, 34, 9_300, "#8FD3FF"],
  [12, 14, 10_600, "#FFF3D6"]
];
export const FIREWORK_TIMES_MS = FIREWORKS.map(([, , at]) => at);

type Star = { left: number; top: number; size: number; delay: number };

function makeStars(): Star[] {
  return Array.from({ length: STAR_COUNT }, () => ({
    left: Math.random() * 100,
    top: Math.random() * 60,
    size: 1 + Math.random() * 2.5,
    delay: -Math.random() * 3
  }));
}

function vars(values: Record<string, string>): CSSProperties {
  return values as CSSProperties;
}

function Firework({ left, top, at, color }: { left: number; top: number; at: number; color: string }) {
  return (
    <div className="xm-bd-firework" style={{ left: `${left}%`, top: `${top}%`, ...vars({ "--bd-at": `${at}ms`, "--bd-color": color }) }}>
      <span className="xm-bd-flash" />
      {Array.from({ length: RAY_COUNT }, (_, index) => (
        <span key={index} className="xm-bd-ray" style={vars({ "--bd-a": `${(index * 360) / RAY_COUNT}deg` })} />
      ))}
    </div>
  );
}

export function BigDelivery() {
  const [stars] = useState(makeStars);
  return (
    <div className="xm-bd" aria-hidden>
      <div className="xm-bd-night" />
      <div className="xm-bd-stars">
        {stars.map((star, index) => (
          <span
            key={index}
            style={{ left: `${star.left}%`, top: `${star.top}%`, width: star.size, height: star.size, ...vars({ "--bd-delay": `${star.delay}s` }) }}
          />
        ))}
      </div>
      <div className="xm-bd-aurora">
        <span className="xm-bd-ribbon xm-bd-ribbon-1" />
        <span className="xm-bd-ribbon xm-bd-ribbon-2" />
        <span className="xm-bd-ribbon xm-bd-ribbon-3" />
      </div>
      <div className="xm-bd-moon" />
      <div className="xm-bd-title">
        <span className="xm-bd-eyebrow">Very rare</span>
        <span className="xm-bd-heading">Santa&rsquo;s Big Delivery</span>
        <span className="xm-bd-sub">Catch the presents before they land</span>
      </div>
      {FIREWORKS.map(([left, top, at, color]) => (
        <Firework key={at} left={left} top={top} at={at} color={color} />
      ))}
      {Array.from({ length: TRAIL_COUNT }, (_, index) => (
        <div
          key={index}
          className="xm-bd-path xm-bd-trail"
          style={vars({ "--bd-lag": `${(index + 1) * TRAIL_STEP_MS}ms`, "--bd-fade": String(1 - index / TRAIL_COUNT) })}
        >
          <span className={index % 3 === 0 ? "xm-bd-glint xm-bd-glint-white" : "xm-bd-glint"} />
        </div>
      ))}
      <div className="xm-bd-path xm-bd-team">
        <div className="xm-bd-swoop">
          <BigSleighArt />
        </div>
      </div>
    </div>
  );
}
