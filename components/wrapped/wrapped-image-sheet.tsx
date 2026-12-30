"use client";

import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";
import { cn } from "@/src/lib/utils";

/**
 * The Wrapped card as a picture. Downloads don't work inside the iPhone app's web view, so on touch
 * screens the picture itself is the way to save it: press and hold, then Save to Photos.
 */
export function WrappedImageSheet({ imageUrl, onClose }: { imageUrl: string; onClose: () => void }) {
  // Only ever rendered after a tap in the browser, so window is there.
  const [touch] = useState(() => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLeaving(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    // Always dark, like the story behind it. Selecting stays on so the picture can be long-pressed.
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Your Wrapped image"
      data-state={leaving ? "closed" : "open"}
      onAnimationEnd={(event) => {
        if (leaving && event.target === event.currentTarget) onClose();
      }}
      className="scrim-motion fixed inset-0 z-[70] flex touch-auto select-auto flex-col items-center justify-center gap-5 bg-[#0F110F]/95 px-5 pb-[calc(env(safe-area-inset-bottom,0px)+1.5rem)] pt-[calc(env(safe-area-inset-top,0px)+4rem)] text-[#ECEFEA]"
    >
      <button
        type="button"
        className="absolute right-3 top-[calc(env(safe-area-inset-top,0px)+0.75rem)] grid size-11 place-items-center rounded-md transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ECEFEA]"
        aria-label="Close"
        onClick={() => setLeaving(true)}
      >
        <X size={20} aria-hidden="true" />
      </button>
      {failed ? (
        <p role="alert" className="text-sm">Couldn&apos;t make your image. Try again in a minute.</p>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- a generated PNG the student long-presses to save
        <img
          src={imageUrl}
          alt="Your InFocus Wrapped card"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={cn(
            "aspect-[9/16] max-h-[calc(100%-5rem)] max-w-full rounded-xl bg-[#1A1D1A] transition-opacity duration-300 [-webkit-touch-callout:default]",
            !loaded && "opacity-40"
          )}
        />
      )}
      {failed ? null : touch ? (
        <p className="text-center text-sm text-[#DCE2DE]">Press and hold the picture, then Save to Photos.</p>
      ) : (
        <a
          className="inline-flex h-11 items-center gap-2 rounded-md bg-[#ECEFEA] px-5 text-sm font-medium text-[#0F110F] transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ECEFEA] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0F110F]"
          href={`${imageUrl}${imageUrl.includes("?") ? "&" : "?"}download=1`}
          download="infocus-wrapped.png"
        >
          <Download size={16} aria-hidden="true" /> Download image
        </a>
      )}
    </div>
  );
}
