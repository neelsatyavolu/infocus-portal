import Link from "next/link";
import { StatusDot } from "@/components/kit/status-tag";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/src/lib/utils";
import { WRAPPED_PATH } from "@/src/lib/wrapped";

/** Top of Home for the two weeks Wrapped is out (watched or not): a card with one main button. */
export function WrappedHomeCard() {
  return (
    <Link
      href={WRAPPED_PATH}
      className="group mb-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-4 rounded-xl bg-card p-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:p-6"
    >
      <span className="flex min-w-0 flex-[1_1_18rem] flex-col gap-1">
        <WrappedLabel />
        <span className="text-xl font-semibold leading-snug text-foreground">Your InFocus Wrapped is here</span>
        <span className="text-pretty text-sm text-subtle">Your packages, shows and holiday leaderboards. Rewatch it anytime until Dec 29.</span>
      </span>
      <span className={cn(buttonVariants(), "max-sm:w-full group-hover:bg-primary/85")}>Watch it</span>
    </Link>
  );
}

export function WrappedLabel() {
  return (
    <span className="flex items-center gap-2 text-[13px] font-medium text-muted-foreground">
      <StatusDot />
      New · Semester 1
    </span>
  );
}
