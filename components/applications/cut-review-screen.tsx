"use client";

import { useCallback, useRef, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Info } from "lucide-react";
import { CutNotes } from "@/components/applications/cut-notes";
import { RoughCutPlayer } from "@/components/applications/rough-cut-player";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { CutNote } from "@/src/lib/applications/answers";
import { briefingParts } from "@/src/lib/applications/briefing";
import type { ApplicantConfig } from "@/src/lib/applications/config";

type Props = {
  open: boolean;
  roundId: string;
  notes: CutNote[];
  config: ApplicantConfig["roughCut"];
  /** Show the briefing popup as soon as the screen opens. */
  briefFirst: boolean;
  onBriefed: () => void;
  onNotesChange: (notes: CutNote[]) => void;
  /** Closes the screen; answers autosave, so this is "save and finish later". */
  onClose: () => void;
  onDone: () => void;
};

/**
 * The full-screen package review: the video with the timestamped notes beside it, a briefing popup
 * on open, and two ways out: save and finish later, or done (which opens the overall questions).
 */
export function CutReviewScreen({ open, roundId, notes, config, briefFirst, onBriefed, onNotesChange, onClose, onDone }: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playhead, setPlayhead] = useState(0);
  const [briefing, setBriefing] = useState(false);
  const enough = notes.length >= config.minNotes;

  // timeupdate doesn't bubble, but a capture listener on an ancestor still hears it, and this works
  // even though the video element only mounts once its signed URL loads.
  const playerBox = useCallback((box: HTMLDivElement | null) => {
    if (!box) return;
    const onTime = (event: Event) => setPlayhead(Math.floor((event.target as HTMLVideoElement).currentTime || 0));
    box.addEventListener("timeupdate", onTime, true);
    box.addEventListener("seeked", onTime, true);
    return () => {
      box.removeEventListener("timeupdate", onTime, true);
      box.removeEventListener("seeked", onTime, true);
    };
  }, []);

  function seek(t: number) {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = t;
    video.focus();
  }

  function closeBriefing(next: boolean) {
    if (next) return;
    setBriefing(false);
    onBriefed();
  }

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => (next ? undefined : onClose())}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content
          className="sheet-bottom-motion fixed inset-0 z-50 flex flex-col bg-background outline-none"
          aria-describedby={undefined}
          onOpenAutoFocus={() => {
            if (briefFirst && config.briefing) setBriefing(true);
          }}
        >
          <header className="flex flex-wrap items-center gap-3 px-4 pb-1 pt-[max(1rem,env(safe-area-inset-top))] md:px-6">
            <DialogPrimitive.Title className="mr-auto text-xl font-semibold">Package review</DialogPrimitive.Title>
            {config.briefing ? (
              <Button type="button" size="sm" variant="ghost" className="max-sm:-mr-3" onClick={() => setBriefing(true)}>
                <Info aria-hidden />
                Instructions
              </Button>
            ) : null}
            <div className="flex items-center gap-2 max-sm:w-full max-sm:*:flex-1 max-sm:*:px-2">
              <Button type="button" size="sm" variant="outline" onClick={onClose}>
                Save and finish later
              </Button>
              <Button type="button" size="sm" disabled={!enough} title={enough ? undefined : `Add at least ${config.minNotes} notes first`} onClick={onDone}>
                I’m done with the review
              </Button>
            </div>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto lg:grid lg:grid-cols-[minmax(0,1fr)_420px] lg:overflow-hidden">
            {/* The video fits the screen's height and lines up with the notes beside it. */}
            <div ref={playerBox} className="p-4 md:p-6 lg:flex lg:flex-col lg:overflow-y-auto lg:pt-4">
              <div className="mx-auto w-full lg:max-w-[calc((100dvh-7rem)*16/9)]">
                <RoughCutPlayer roundId={roundId} videoRef={videoRef} className="rounded-lg" />
                {!enough ? (
                  <p className="mt-3 text-[13px] text-muted-foreground">Add at least {config.minNotes} notes before you finish the review.</p>
                ) : null}
              </div>
            </div>
            <div className="p-4 pt-0 md:p-6 md:pt-0 lg:overflow-y-auto lg:pl-0 lg:pt-4">
              <CutNotes
                notes={notes}
                categories={config.categories}
                minNotes={config.minNotes}
                maxNotes={config.maxNotes}
                maxChars={config.noteMaxChars}
                playhead={playhead}
                onPause={() => videoRef.current?.pause()}
                onSeek={seek}
                onChange={onNotesChange}
              />
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>

      <Dialog open={briefing} onOpenChange={closeBriefing}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Before you start</DialogTitle>
            <DialogDescription className="sr-only">What to do in the package review</DialogDescription>
          </DialogHeader>
          <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">
            {briefingParts(config.briefing).map((part, index) =>
              part.href ? (
                <a key={index} href={part.href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                  {part.text}
                </a>
              ) : (
                part.text
              )
            )}
          </p>
          <DialogFooter>
            <Button type="button" onClick={() => closeBriefing(false)}>
              Got it
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DialogPrimitive.Root>
  );
}
