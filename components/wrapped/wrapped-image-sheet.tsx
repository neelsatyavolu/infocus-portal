"use client";

import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";

/**
 * The Wrapped card as a picture. Downloads don't work inside the iPhone app's web view, so on touch
 * screens the picture itself is the way to save it: press and hold, then Save to Photos.
 */
export function WrappedImageSheet({ imageUrl, onClose }: { imageUrl: string; onClose: () => void }) {
  // Only ever rendered after a tap in the browser, so window is there.
  const [touch] = useState(() => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Your Wrapped image"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 70,
        background: "rgba(15,17,15,0.96)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 16,
        padding: "calc(env(safe-area-inset-top, 0px) + 56px) 20px calc(env(safe-area-inset-bottom, 0px) + 24px)",
        boxSizing: "border-box",
        userSelect: "auto",
        WebkitUserSelect: "auto",
        touchAction: "auto"
      }}
    >
      <button
        type="button"
        className="wr-icon-btn"
        aria-label="Close"
        onClick={onClose}
        style={{ position: "absolute", top: "calc(env(safe-area-inset-top, 0px) + 8px)", right: 8, color: "#ecefea" }}
      >
        <X size={22} aria-hidden="true" />
      </button>
      {failed ? (
        <p style={{ color: "#ff7a8a", fontSize: 14, margin: 0 }}>Couldn&apos;t make your image. Try again in a minute.</p>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- a generated PNG the student long-presses to save
        <img
          src={imageUrl}
          alt="Your InFocus Wrapped card"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          style={{
            maxHeight: "calc(100% - 80px)",
            maxWidth: "100%",
            aspectRatio: "9 / 16",
            background: "#1a1d1a",
            opacity: loaded ? 1 : 0.4,
            transition: "opacity 300ms ease",
            WebkitTouchCallout: "default"
          }}
        />
      )}
      {touch ? (
        <p style={{ color: "#dce2de", fontSize: 14, margin: 0, textAlign: "center" }}>Press and hold the picture, then Save to Photos.</p>
      ) : (
        <a className="wr-btn wr-btn-primary" href={`${imageUrl}${imageUrl.includes("?") ? "&" : "?"}download=1`} download="infocus-wrapped.png" style={{ flex: "none" }}>
          <Download size={16} aria-hidden="true" /> Download image
        </a>
      )}
    </div>
  );
}
