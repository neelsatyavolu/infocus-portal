"use client";

import Link from "next/link";
import { useWelcomeOpen } from "@/components/season-notice";
import { Kbd } from "@/components/kit/kbd";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useHolidayContests } from "@/components/use-holiday-contests";
import { needsThanksgivingWelcome } from "@/src/lib/thanksgiving";
import { isLeaderboardOpen, type HarvestContest } from "@/src/lib/thanksgiving-board";
import { LeafSprite, PieSprite, TurkeySprite } from "./sprites";

const WELCOMED_KEY = "infocus-thanksgiving-welcome";

const WHAT_HAPPENS = [
  ["Visitors drop by.", "Leaves fall, pies turn up at the edges and a turkey struts along the bottom. Catch the leaves and eat the pies; the Portal keeps count."],
  ["Watch for the big one.", "Once in a while, a wild turkey as tall as the window walks in, sizes you up and pecks holes in your screen."],
  ["You'll hear it.", "Rustles, gobbles and gusts of wind start after your first click."],
  ["Work still works.", "Everything stays clickable, and the big turkey stays away during videos, teleprompter run mode and dialogs."]
] as const;

const CLIMB_THE_BOARD = [
  "Climb the board.",
  "Every leaf, pie, wishbone, giant turkey sighting and pardoned turkey counts on the class leaderboard (Leaderboard in the menu)."
] as const;

/** The leaderboard line only while there is a leaderboard to climb (a contest year, before the reveal). */
function whatHappens(contest: HarvestContest): ReadonlyArray<readonly [string, string]> {
  return isLeaderboardOpen(new Date(), contest) ? [...WHAT_HAPPENS.slice(0, 2), CLIMB_THE_BOARD, ...WHAT_HAPPENS.slice(2)] : WHAT_HAPPENS;
}

export function needsWelcome(): boolean {
  try {
    return needsThanksgivingWelcome(window.localStorage.getItem(WELCOMED_KEY), new Date());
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
 * The first time a browser opens the Portal each November: what the harvest theme does, a hint
 * that there are secrets to find, and where to turn things off (Settings → Appearance).
 */
export function ThanksgivingWelcome({ onClosed }: { onClosed?: () => void }) {
  const [open, setOpen] = useWelcomeOpen(needsWelcome);
  const { thanksgiving: contest } = useHolidayContests();

  function close() {
    markWelcomed();
    setOpen(false);
    onClosed?.();
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? setOpen(true) : close())}>
      <DialogContent className="max-w-md" hideClose>
        <div className="tg-welcome-art" aria-hidden>
          <LeafSprite variant={1} />
          <TurkeySprite />
          <PieSprite />
        </div>
        <DialogHeader className="pr-0">
          <DialogTitle className="text-xl">The Portal is stuffed</DialogTitle>
          <DialogDescription>Through November 30, InFocus Portal is dressed for the harvest.</DialogDescription>
        </DialogHeader>
        <ul className="space-y-3 text-sm leading-normal">
          {whatHappens(contest).map(([title, detail]) => (
            <li key={title}>
              <span className="font-semibold text-foreground">{title}</span>{" "}
              <span className="text-muted-foreground">{detail}</span>
            </li>
          ))}
        </ul>
        <p className="rounded-lg bg-fill p-4 text-sm leading-6 text-foreground">
          Secrets are hidden all over the Portal. Try typing <Kbd className="bg-popover">g</Kbd> <Kbd className="bg-popover">o</Kbd> <Kbd className="bg-popover">b</Kbd> <Kbd className="bg-popover">b</Kbd> <Kbd className="bg-popover">l</Kbd>{" "}
          <Kbd className="bg-popover">e</Kbd> anywhere outside a text box. That&apos;s one. There are more, and not all of them are typed.
        </p>
        <p className="text-[13px] text-muted-foreground">
          Too much? Turn the colors, sounds or the giant turkey off in{" "}
          <Link href="/settings#appearance" className="underline underline-offset-2" onClick={close}>
            Settings → Appearance
          </Link>
          .
        </p>
        <DialogFooter sticky>
          <Button onClick={close} className="w-full sm:w-auto">
            Pass the gravy
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
