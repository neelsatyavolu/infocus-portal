"use client";

import type { ReactNode } from "react";
import { useExit } from "./use-exit";

/**
 * A bar over the stage (audio blocked, someone waiting). It rises in, and on its way out it no
 * longer takes room, so the tiles glide up under it.
 */
export function CallNotice({ open, children }: { open: boolean; children: ReactNode }) {
  const { gone, motion } = useExit(open);
  if (gone) return null;
  return (
    <div className="relative z-10 shrink-0 data-[state=closed]:h-0" data-state={motion["data-state"]}>
      <div
        {...motion}
        className="px-2 pt-2 data-[state=open]:animate-[rise-in_var(--dur-spring)_var(--spring)] data-[state=closed]:animate-[dialog-out_var(--dur-leave)_var(--leave)_forwards]"
      >
        {children}
      </div>
    </div>
  );
}
