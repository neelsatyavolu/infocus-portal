"use client";

import "./wrapped.css";
import Link from "next/link";
import { useEffect, useState } from "react";
import { WRAPPED_RELEASE_AT } from "@/src/lib/wrapped";

function parts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((n) => String(n).padStart(2, "0"));
}

/** Before release: a countdown to 12 PM Pacific, Dec 15. Reloads itself when it hits zero. */
export function WrappedTeaser() {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    let reloading = false;
    const tick = () => {
      const ms = WRAPPED_RELEASE_AT.getTime() - Date.now();
      setLeft(ms);
      // Reload once, a few seconds late and spread out, so a fast clock or the whole class at noon
      // doesn't hammer the server. If it's still the teaser after that, the next visit shows Wrapped.
      if (ms <= 0 && !reloading && !sessionStorage.getItem("wrapped-teaser-reloaded")) {
        reloading = true;
        sessionStorage.setItem("wrapped-teaser-reloaded", "1");
        window.setTimeout(() => window.location.reload(), 2000 + Math.random() * 6000);
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);
  const [h, m, s] = parts(left ?? 0);
  return (
    <div className="wr-root" style={{ touchAction: "auto" }}>
      <div className="wr-card wr-theme-ink">
        <div className="wr-slide">
          <span className="wr-rec">
            <span className="wr-rec-dot" />
            STANDBY
          </span>
          <span className="wr-title">Wrapped</span>
          <span className="wr-unit">drops Tuesday, Dec 15 at 12:00 PM.</span>
          <span className="wr-big" style={{ fontSize: "14cqw" }} aria-live="off">
            {left === null ? "--:--:--" : `${h}:${m}:${s}`}
          </span>
          <p className="wr-line" style={{ margin: 0 }}>
            Your semester in packages, shows, notes and holiday leaderboards. Come back then.
          </p>
          <Link href="/dashboard" className="wr-btn" style={{ flex: "none", alignSelf: "flex-start" }}>
            Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}
