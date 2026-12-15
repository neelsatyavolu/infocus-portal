"use client";

import "./wrapped.css";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Link2, RotateCcw, X, Image as ImageIcon } from "lucide-react";
import { toast } from "sonner";
import type { WrappedSlide } from "@/src/lib/wrapped-slides";
import { WrappedSlideView } from "./wrapped-slide";
import { WrappedImageSheet } from "./wrapped-image-sheet";

/** How long each slide stays before moving on by itself; the summary waits for the student. */
const SLIDE_MS = 7000;
const HOLD_MS = 180;
const SWIPE_PX = 50;
/** Past this, a press is a swipe and never becomes a hold. */
const MOVE_PX = 10;
/** Leave the screen's left edge to the iPhone's swipe-back gesture. */
const EDGE_PX = 24;

type Props = {
  slides: WrappedSlide[];
  shareUrl: string | null;
  imageUrl: string;
  closeHref: Route;
};

export function WrappedStory({ slides, shareUrl, imageUrl, closeHref }: Props) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [imageOpen, setImageOpen] = useState(false);
  const press = useRef<{ x: number; y: number; at: number; held: boolean; timer: number } | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const slide = slides[index]!;
  const last = index === slides.length - 1;

  const go = useCallback((next: number) => setIndex(Math.max(0, Math.min(slides.length - 1, next))), [slides.length]);
  const close = useCallback(() => router.push(closeHref), [router, closeHref]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (imageOpen) return;
      if (event.key === " " && (event.target as HTMLElement)?.closest?.("button, a")) return;
      if (event.key === "ArrowRight" || event.key === " ") {
        event.preventDefault();
        go(index + 1);
      } else if (event.key === "ArrowLeft") go(index - 1);
      else if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, index, close, imageOpen]);

  // Pause while the tab is hidden, so nobody comes back to the last slide.
  useEffect(() => {
    const onVisibility = () => setPaused(document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest("button, a")) return;
    if (event.clientX < EDGE_PX) return;
    // Keep getting this pointer's events even if it leaves the card, so a hold always ends.
    event.currentTarget.setPointerCapture?.(event.pointerId);
    const timer = window.setTimeout(() => {
      if (press.current) press.current.held = true;
      setPaused(true);
    }, HOLD_MS);
    press.current = { x: event.clientX, y: event.clientY, at: Date.now(), held: false, timer };
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const start = press.current;
    if (!start || start.held) return;
    // Moving means a swipe, not a hold.
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > MOVE_PX) window.clearTimeout(start.timer);
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const start = press.current;
    press.current = null;
    setPaused(false);
    if (!start) return;
    window.clearTimeout(start.timer);
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    // Swipes first, however long they took.
    if (dy > 90 && Math.abs(dy) > Math.abs(dx)) return close();
    if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy)) return go(dx < 0 ? index + 1 : index - 1);
    // A hold that barely moved only pauses.
    if (start.held) return;
    const rect = cardRef.current?.getBoundingClientRect();
    if (!rect) return;
    go(event.clientX - rect.left < rect.width * 0.3 ? index - 1 : index + 1);
  };

  const onPointerCancel = () => {
    if (press.current) window.clearTimeout(press.current.timer);
    press.current = null;
    setPaused(false);
  };

  const shareLink = async () => {
    if (!shareUrl) return;
    const data = { title: "My InFocus Wrapped", text: "My semester at InFocus, wrapped.", url: shareUrl };
    try {
      if (typeof navigator.share === "function") {
        await navigator.share(data);
        return;
      }
    } catch (error) {
      if ((error as Error)?.name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success("Link copied. Paste it anywhere to show off your Wrapped.");
    } catch {
      toast.error("Couldn't copy the link. Press and hold to copy it: " + shareUrl);
    }
  };

  const actions = (
    <div className="wr-actions wr-fade" style={{ "--d": "900ms" } as CSSProperties}>
      {shareUrl ? (
        <button type="button" className="wr-btn wr-btn-primary" onClick={shareLink}>
          <Link2 size={16} aria-hidden="true" /> Share link
        </button>
      ) : null}
      <button type="button" className="wr-btn" onClick={() => setImageOpen(true)}>
        <ImageIcon size={16} aria-hidden="true" /> Save image
      </button>
      <button type="button" className="wr-btn" onClick={() => go(0)}>
        <RotateCcw size={16} aria-hidden="true" /> Replay
      </button>
    </div>
  );

  return (
    <div className="wr-root" role="region" aria-roledescription="story" aria-label="InFocus Wrapped">
      <button type="button" className="wr-arrow" aria-label="Previous slide" disabled={index === 0} onClick={() => go(index - 1)}>
        <ChevronLeft size={22} aria-hidden="true" />
      </button>

      <div
        ref={cardRef}
        className={`wr-card wr-theme-${slide.theme} ${paused || imageOpen ? "wr-paused" : ""}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onContextMenu={(event) => event.preventDefault()}
      >
        <div className="wr-progress" aria-hidden="true">
          {slides.map((s, i) => (
            <div key={s.id} className={`wr-seg ${i < index ? "wr-seg-done" : ""} ${i === index && !last ? "wr-seg-active" : ""} ${i === index && last ? "wr-seg-done" : ""}`}>
              <div
                className="wr-seg-fill"
                style={{ "--wr-dur": `${SLIDE_MS}ms` } as CSSProperties}
                onAnimationEnd={i === index && !last ? () => go(index + 1) : undefined}
              />
            </div>
          ))}
        </div>
        <div className="wr-top">
          <span>INFOCUS WRAPPED</span>
          <button type="button" className="wr-icon-btn" aria-label="Close Wrapped" onClick={close}>
            <X size={22} aria-hidden="true" />
          </button>
        </div>

        <div aria-live="polite" style={{ position: "absolute", inset: 0 }}>
          <WrappedSlideView key={slide.id} slide={slide} index={index} summaryActions={slide.kind === "summary" ? actions : undefined} />
        </div>

        {index === 0 ? <div className="wr-hint">Tap or swipe · hold to pause</div> : null}
      </div>

      <button type="button" className="wr-arrow" aria-label="Next slide" disabled={last} onClick={() => go(index + 1)}>
        <ChevronRight size={22} aria-hidden="true" />
      </button>

      {imageOpen ? <WrappedImageSheet imageUrl={imageUrl} onClose={() => setImageOpen(false)} /> : null}
    </div>
  );
}
