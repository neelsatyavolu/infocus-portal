"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { WRAPPED_DAY_LETTERS } from "@/src/lib/wrapped";
import type { WrappedSlide } from "@/src/lib/wrapped-slides";

const delay = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** A number that counts up from zero, easing out, like a scoreboard settling. */
function CountUp({ to, decimals = 0, startAfter = 250 }: { to: number; decimals?: number; startAfter?: number }) {
  const [value, setValue] = useState(() => (prefersReducedMotion() ? to : 0));
  useEffect(() => {
    if (prefersReducedMotion()) return;
    let frame = 0;
    const duration = Math.min(1800, 700 + Math.log10(Math.max(to, 1)) * 450);
    const timer = window.setTimeout(() => {
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        setValue(to * (1 - Math.pow(1 - t, 4)));
        if (t < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    }, startAfter);
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [to, startAfter]);
  return <>{value.toFixed(decimals)}</>;
}

function Rise({ d, className, children }: { d: number; className?: string; children: ReactNode }) {
  return (
    <span className={`wr-mask ${className ?? ""}`}>
      <span className="wr-rise" style={delay(d)}>
        {children}
      </span>
    </span>
  );
}

/** Background shapes; the variant rotates with the slide so the deck never repeats itself twice in a row. */
function Shapes({ variant }: { variant: number }) {
  if (variant === 0) {
    return (
      <div className="wr-shapes" aria-hidden="true">
        <div className="wr-shape wr-band" style={{ ...delay(150), bottom: "16%", width: "62%" }} />
        <div className="wr-shape wr-shape-b wr-band" style={{ ...delay(260), bottom: "calc(16% + 11cqw)", width: "38%" }} />
        <div className="wr-shape wr-band" style={{ ...delay(370), bottom: "calc(16% + 22cqw)", width: "20%" }} />
      </div>
    );
  }
  if (variant === 1) {
    return (
      <div className="wr-shapes" aria-hidden="true">
        <div className="wr-shape wr-block" style={{ ...delay(100), right: "-12cqw", top: "9%", width: "46cqw", height: "46cqw" }} />
        <div className="wr-shape wr-shape-b wr-block" style={{ ...delay(250), right: "26cqw", top: "calc(9% + 30cqw)", width: "16cqw", height: "16cqw" }} />
      </div>
    );
  }
  if (variant === 2) {
    return (
      <div className="wr-shapes" aria-hidden="true">
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <div
            key={i}
            className={`wr-shape wr-meter ${i % 2 ? "wr-shape-b" : ""}`}
            style={{ ...delay(i * 140), right: `${4 + i * 6}cqw`, height: `${18 + ((i * 37) % 30)}%` }}
          />
        ))}
      </div>
    );
  }
  return (
    <div className="wr-shapes" aria-hidden="true">
      <div className="wr-finder" style={delay(150)}>
        <span className="wr-corner" />
        <span className="wr-corner" />
        <span className="wr-corner" />
        <span className="wr-corner" />
      </div>
    </div>
  );
}

function StatSlide({ slide }: { slide: Extract<WrappedSlide, { kind: "stat" }> }) {
  const numeric = typeof slide.value === "number";
  return (
    <>
      <Rise d={150} className="wr-kicker">{slide.kicker}</Rise>
      <Rise d={300} className={numeric ? "wr-big" : "wr-big-text"}>
        {numeric ? <CountUp to={slide.value as number} decimals={slide.decimals} startAfter={450} /> : slide.value}
      </Rise>
      <Rise d={520} className="wr-unit">{slide.unit}</Rise>
      {slide.list && slide.list.length > 0 ? (
        <div className="wr-list">
          {slide.list.map((row, i) => (
            <div key={row.label + i} className="wr-row" style={delay(900 + i * 160)}>
              <span>{row.label}</span>
              <span>{row.value}</span>
            </div>
          ))}
        </div>
      ) : null}
      {slide.line ? (
        <p className="wr-line wr-fade" style={{ ...delay(1300), margin: 0 }}>
          {slide.line}
        </p>
      ) : null}
      {slide.foot ? (
        <div className="wr-foot wr-fade" style={delay(1700)}>
          {slide.foot}
        </div>
      ) : null}
    </>
  );
}

export function WrappedSlideView({
  slide,
  index,
  summaryActions
}: {
  slide: WrappedSlide;
  index: number;
  summaryActions?: ReactNode;
}) {
  return (
    <div className="wr-slide">
      <div className="wr-field" aria-hidden="true" />
      {slide.kind !== "summary" ? <Shapes variant={slide.kind === "archetype" ? 3 : index % 3} /> : null}

      {slide.kind === "intro" ? (
        <>
          <span className="wr-rec">
            <span className="wr-rec-dot" style={delay(200)} />
            <Rise d={350}>REC · {slide.kicker}</Rise>
          </span>
          <Rise d={600} className="wr-title">{slide.title}</Rise>
          <Rise d={780} className="wr-title" >Wrapped</Rise>
          <p className="wr-line wr-fade" style={{ ...delay(1300), margin: 0 }}>
            {slide.line}
          </p>
        </>
      ) : null}

      {slide.kind === "stat" ? <StatSlide slide={slide} /> : null}

      {slide.kind === "bars" ? (
        <>
          <Rise d={150} className="wr-kicker">{slide.kicker}</Rise>
          <div className="wr-bars" role="img" aria-label={`Activity by day of the week; busiest ${slide.big}`}>
            {slide.byDay.map((count, i) => {
              const max = Math.max(...slide.byDay, 1);
              return (
                <div key={i} className="wr-bar-col">
                  <div
                    className={`wr-bar ${i === slide.peak ? "wr-bar-peak" : ""}`}
                    style={{ ...delay(350 + i * 90), height: `${Math.max(4, (count / max) * 100)}%` }}
                  />
                  <span className="wr-bar-label">{WRAPPED_DAY_LETTERS[i]}</span>
                </div>
              );
            })}
          </div>
          <Rise d={1100} className="wr-big-text">{slide.big}</Rise>
          <p className="wr-line wr-fade" style={{ ...delay(1500), margin: 0 }}>
            {slide.line}
          </p>
        </>
      ) : null}

      {slide.kind === "ranks" ? (
        <>
          <Rise d={150} className="wr-kicker">{slide.kicker}</Rise>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {slide.items.map((item, i) => (
              <div key={item.name} className="wr-rank" style={delay(400 + i * 350)}>
                <span className="wr-rank-num">{item.value}</span>
                <span style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                  <span className="wr-rank-name">{item.name}</span>
                  <span className="wr-rank-detail">{item.detail}</span>
                </span>
              </div>
            ))}
          </div>
        </>
      ) : null}

      {slide.kind === "archetype" ? (
        <>
          <Rise d={300} className="wr-kicker">{slide.kicker}</Rise>
          <Rise d={1000} className="wr-big-text">{slide.name}</Rise>
          <p className="wr-line wr-fade" style={{ ...delay(1500), margin: 0 }}>
            {slide.line}
          </p>
          {slide.reasons.length > 0 ? (
            <div className="wr-list">
              {slide.reasons.map((reason, i) => (
                <div key={reason} className="wr-row" style={delay(1900 + i * 200)}>
                  <span>Because</span>
                  <span>{reason}</span>
                </div>
              ))}
            </div>
          ) : null}
        </>
      ) : null}

      {slide.kind === "summary" ? (
        <div className="wr-sum">
          <div className="wr-sum-card">
            <div className="wr-kicker" style={{ color: "#dce2de" }}>
              {slide.kicker}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <span style={{ fontSize: "9cqw", fontWeight: 600, letterSpacing: "-0.03em", lineHeight: 1 }}>{slide.name}</span>
              <span style={{ fontSize: "5cqw", fontWeight: 500, color: "#dce2de" }}>{slide.archetype}</span>
            </div>
            <div className="wr-sum-grid">
              {slide.headlines.map((h, i) => (
                <div key={h.label} className="wr-fade" style={{ ...delay(400 + i * 110), display: "flex", flexDirection: "column", gap: 2 }}>
                  <span className="wr-sum-label">{h.label}</span>
                  <span className="wr-sum-value">{h.value}</span>
                </div>
              ))}
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "3cqw", color: "#dce2de" }}>
              <span>infocusportal.com</span>
              <span>As of {slide.asOf}</span>
            </div>
          </div>
          {summaryActions}
        </div>
      ) : null}
    </div>
  );
}
