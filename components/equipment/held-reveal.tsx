"use client";

import { memo, type ReactNode } from "react";
import { Reveal } from "@/components/kit/motion";

/** Keeps its last children while `held`, so a message or list doesn't change on its way out. */
export const Held = memo(
  function Held({ children }: { held: boolean; children: ReactNode }) {
    return children;
  },
  (_, next) => next.held
);

/** A Reveal for content that is gone once closed (an error, a note): it folds away as it was. */
export function HeldReveal({ open, className, children }: { open: boolean; className?: string; children: ReactNode }) {
  return (
    <Reveal open={open} className={className}>
      <Held held={!open}>{children}</Held>
    </Reveal>
  );
}
