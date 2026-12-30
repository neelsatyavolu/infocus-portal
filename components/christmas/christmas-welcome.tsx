"use client";

import Link from "next/link";
import { useWelcomeOpen } from "@/components/season-notice";
import { Kbd } from "@/components/kit/kbd";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { needsChristmasWelcome } from "@/src/lib/christmas";
import { CocoaSprite, GiftSprite, GingerbreadSprite } from "./sprites";

const WELCOMED_KEY = "infocus-christmas-welcome";

const WHAT_HAPPENS = [
  ["The Portal is decorated.", "A garland of lights under the top bar, snow on the cards, and a little snowy village along the bottom of the window."],
  ["Visitors drop by.", "Presents float down, a gingerbread man runs along the bottom and cocoa turns up at the edges. Catch, chase and sip; every catch counts on the Christmas leaderboard, and your presents pile up under the tree."],
  ["Look up.", "Santa's sleigh flies over now and then. Wave at him. Shooting stars are rarer, and the middle bow on the garland does something."],
  ["Work still works.", "Everything stays clickable underneath. Sleigh bells start after your first click."]
] as const;

export function needsWelcome(): boolean {
  try {
    return needsChristmasWelcome(window.localStorage.getItem(WELCOMED_KEY), new Date());
  } catch {
    return false;
  }
}

function markWelcomed() {
  try {
    window.localStorage.setItem(WELCOMED_KEY, String(new Date().getFullYear()));
  } catch {
    // Storage blocked: needsWelcome() already says no, so nothing repeats.
  }
}

/**
 * The first time a browser opens the Portal each Christmas season (from Nov 28): what the Christmas theme does, a hint
 * that there are secrets to find, and where to turn things off (Settings → Appearance).
 */
export function ChristmasWelcome({ onClosed }: { onClosed?: () => void }) {
  const [open, setOpen] = useWelcomeOpen(needsWelcome);

  function close() {
    markWelcomed();
    setOpen(false);
    onClosed?.();
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? setOpen(true) : close())}>
      <DialogContent className="max-w-md" hideClose>
        <div className="xm-welcome-art" aria-hidden>
          <GiftSprite variant={0} />
          <GingerbreadSprite />
          <CocoaSprite />
        </div>
        <DialogHeader className="pr-0">
          <DialogTitle className="text-xl">Merry Christmas from InFocus</DialogTitle>
          <DialogDescription>Through December 31, InFocus Portal is dressed for the holidays.</DialogDescription>
        </DialogHeader>
        <ul className="space-y-3 text-sm leading-normal">
          {WHAT_HAPPENS.map(([title, detail]) => (
            <li key={title}>
              <span className="font-semibold text-foreground">{title}</span>{" "}
              <span className="text-muted-foreground">{detail}</span>
            </li>
          ))}
        </ul>
        <p className="rounded-lg bg-fill p-4 text-sm leading-6 text-foreground">
          Secrets are hidden all over the Portal. Try typing <Kbd className="bg-popover">s</Kbd> <Kbd className="bg-popover">n</Kbd> <Kbd className="bg-popover">o</Kbd> <Kbd className="bg-popover">w</Kbd> anywhere outside a
          text box. That&apos;s one. There are more, and not all of them are typed.
        </p>
        <p className="text-[13px] text-muted-foreground">
          Too much? Turn the colors, snow or sounds off in{" "}
          <Link href="/settings#appearance" className="underline underline-offset-2" onClick={close}>
            Settings → Appearance
          </Link>
          .
        </p>
        <DialogFooter sticky>
          <Button onClick={close} className="w-full sm:w-auto">
            Deck the halls
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
