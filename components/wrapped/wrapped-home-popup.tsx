"use client";

import { useEffect, useState } from "react";
import { whenPageReady } from "@/components/season-notice";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { WRAPPED_PATH } from "@/src/lib/wrapped";
import { WrappedLabel } from "./wrapped-home-card";

const SEEN_KEY = "infocus-wrapped-popup-seen";

function alreadySeen() {
  try {
    return window.localStorage.getItem(SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

function markSeen() {
  try {
    window.localStorage.setItem(SEEN_KEY, "1");
  } catch {
    // Private mode: it may show again next time, which is fine.
  }
}

/**
 * The first visit to Home after Wrapped comes out: a popup with one way in. Shows once per
 * browser; the Home card stays for rewatching.
 */
export function WrappedHomePopup() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (alreadySeen()) return;
    // A beat after Home paints, so it reads as an announcement rather than a flash.
    return whenPageReady(() => {
      markSeen();
      setOpen(true);
    });
  }, []);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <WrappedLabel />
          <DialogTitle className="text-2xl">Your InFocus Wrapped is here</DialogTitle>
          <DialogDescription>
            Your packages, shows and holiday leaderboards from Semester 1, in a story made for you.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose className={buttonVariants({ variant: "outline" })}>Later</DialogClose>
          <Link href={WRAPPED_PATH} onClick={() => setOpen(false)} className={buttonVariants()}>
            Watch it
          </Link>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
