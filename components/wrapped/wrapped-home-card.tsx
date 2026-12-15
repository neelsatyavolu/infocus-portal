import Link from "next/link";
import { WRAPPED_PATH } from "@/src/lib/wrapped";

/** Top of Home for the two weeks Wrapped is out (watched or not): an Ink plate with the green strip (DESIGN.md §14). */
export function WrappedHomeCard() {
  return (
    <Link
      href={WRAPPED_PATH}
      className="group mb-6 flex items-center justify-between gap-4 border-b-4 border-[var(--brand-fill)] bg-[#0F110F] px-5 py-4 text-[#ECEFEA] transition-colors hover:bg-[#1A1D1A] focus-visible:outline-2 focus-visible:outline-[var(--brand-green)] sm:px-6"
    >
      <span className="flex flex-col gap-1">
        <span className="flex items-center gap-2 text-[11px] font-medium tracking-[0.18em] text-[#2BB36E]">
          <span className="rec-dot rec-dot-red" aria-hidden="true" />
          NEW · SEMESTER 1
        </span>
        <span className="text-xl font-semibold tracking-tight sm:text-2xl">Your InFocus Wrapped is here</span>
        <span className="text-sm text-[#DCE2DE]">Your packages, shows and holiday leaderboards. Rewatch it anytime until Dec 29.</span>
      </span>
      <span className="shrink-0 rounded-md bg-[var(--brand-fill)] px-4 py-2.5 text-sm font-medium text-[var(--on-brand)] group-hover:bg-[var(--brand-fill-hover)]">
        Watch it
      </span>
    </Link>
  );
}
