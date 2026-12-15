"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { WRAPPED_PATH } from "@/src/lib/wrapped";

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
    const id = window.setTimeout(() => {
      markSeen();
      setOpen(true);
    }, 600);
    return () => window.clearTimeout(id);
  }, []);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="gap-0 overflow-hidden border-0 bg-[#0F110F] p-0 text-[#ECEFEA] sm:max-w-md sm:rounded-md [&>button]:text-[#ECEFEA]">
        <div className="flex flex-col gap-3 px-6 pb-6 pt-8">
          <span className="flex items-center gap-2 text-[11px] font-medium tracking-[0.18em] text-[#2BB36E]">
            <span className="rec-dot rec-dot-red" aria-hidden="true" />
            NEW · SEMESTER 1
          </span>
          <DialogTitle className="text-3xl font-semibold leading-tight tracking-tight text-[#ECEFEA]">
            Your InFocus Wrapped is here
          </DialogTitle>
          <DialogDescription className="text-base text-[#DCE2DE]">
            Your packages, shows and holiday leaderboards from Semester 1, in a story made for you.
          </DialogDescription>
          <div className="mt-3 flex items-center gap-3">
            <Link
              href={WRAPPED_PATH}
              onClick={() => setOpen(false)}
              className="rounded-md bg-[var(--brand-fill)] px-5 py-2.5 text-sm font-medium text-[var(--on-brand)] hover:bg-[var(--brand-fill-hover)] focus-visible:outline-2 focus-visible:outline-[#2BB36E]"
            >
              Watch it
            </Link>
            <DialogClose className="rounded-md px-4 py-2.5 text-sm font-medium text-[#DCE2DE] hover:text-[#ECEFEA]">
              Later
            </DialogClose>
          </div>
        </div>
        <div className="h-1 bg-[var(--brand-fill)]" aria-hidden="true" />
      </DialogContent>
    </Dialog>
  );
}
