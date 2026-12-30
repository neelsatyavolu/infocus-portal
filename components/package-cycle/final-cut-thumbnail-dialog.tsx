"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { MediaRange } from "@/components/media-range";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { captureVideoElementFrame } from "@/src/lib/video-thumbnail-client";

/** One frame at 30 fps: the step buttons and arrow keys move this far. */
const FRAME_SECONDS = 1 / 30;
const THUMBNAIL_MAX_WIDTH = 1280;

function formatTime(seconds: number) {
  const whole = Math.max(0, seconds);
  const minutes = Math.floor(whole / 60);
  const rest = whole - minutes * 60;
  return `${minutes}:${rest.toFixed(1).padStart(4, "0")}`;
}

/**
 * Scrub the Final Cut and pick the frame that becomes its YouTube thumbnail and infocusnews.tv featured image.
 * `source` is the just-uploaded file (right after upload) or the Final Cut's playback URL (choosing later).
 */
export function FinalCutThumbnailDialog({
  open,
  rowId,
  source,
  onOpenChange,
  onSaved
}: {
  open: boolean;
  rowId: string;
  source: File | string | null;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  // The last video stays on screen while the dialog closes.
  const [shown, setShown] = useState(source);
  if (source && source !== shown) setShown(source);
  const objectUrl = useMemo(() => (shown instanceof File ? URL.createObjectURL(shown) : null), [shown]);
  useEffect(() => () => {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }, [objectUrl]);
  const src = typeof shown === "string" ? shown : objectUrl;
  const [duration, setDuration] = useState(0);
  const [time, setTime] = useState(0);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [prevOpen, setPrevOpen] = useState(open);
  if (open !== prevOpen) {
    // Each opening starts at the first frame.
    setPrevOpen(open);
    setReady(false);
    setDuration(0);
    setTime(0);
  }

  function seek(seconds: number) {
    const video = videoRef.current;
    if (!video) return;
    const next = Math.max(0, Math.min(duration || seconds, seconds));
    video.currentTime = next;
    setTime(next);
  }

  async function save() {
    const video = videoRef.current;
    if (!video) return;
    setSaving(true);
    try {
      let image: Blob;
      try {
        image = await captureVideoElementFrame(video, THUMBNAIL_MAX_WIDTH);
      } catch {
        toast.error("Could not grab that frame. Try another spot, or reload the page and try again.");
        return;
      }
      const body = new FormData();
      body.set("rowId", rowId);
      body.set("file", image, "thumbnail.jpg");
      const response = await fetch("/api/package-cycle/thumbnail", { method: "POST", body });
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: { message?: string } };
        toast.error(payload.error?.message ?? "Could not save the thumbnail.");
        return;
      }
      toast.success("Thumbnail saved.");
      onOpenChange(false);
      onSaved();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Choose a thumbnail</DialogTitle>
          <DialogDescription>
            Scrub to the best moment in your package. That frame becomes the thumbnail on YouTube and the featured
            image on infocusnews.tv.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="overflow-hidden rounded-md bg-black">
            {src ? (
              <video
                ref={videoRef}
                key={src}
                src={src}
                crossOrigin={typeof shown === "string" ? "anonymous" : undefined}
                muted
                playsInline
                preload="auto"
                className="aspect-video w-full object-contain"
                onLoadedMetadata={(event) => setDuration(event.currentTarget.duration || 0)}
                onLoadedData={() => setReady(true)}
                onSeeked={(event) => setTime(event.currentTarget.currentTime)}
              />
            ) : (
              <div className="aspect-video w-full" />
            )}
          </div>
          <MediaRange value={time} max={duration} step={FRAME_SECONDS} label="Thumbnail frame" onChange={seek} />
          <div className="flex items-center justify-between gap-3">
            <span className="font-mono text-sm tabular-nums text-muted-foreground">
              {formatTime(time)} / {formatTime(duration)}
            </span>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!ready}
                aria-label="Back one frame"
                onClick={() => seek(time - FRAME_SECONDS)}
              >
                <ChevronLeft aria-hidden />
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!ready}
                aria-label="Forward one frame"
                onClick={() => seek(time + FRAME_SECONDS)}
              >
                <ChevronRight aria-hidden />
              </Button>
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Later
          </Button>
          <Button type="button" disabled={!ready || saving} onClick={() => void save()}>
            {saving ? "Saving…" : "Use this frame"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
