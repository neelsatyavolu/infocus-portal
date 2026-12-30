import type { ReactNode } from "react";
import { cn } from "@/src/lib/utils";

const DOT = { success: "bg-[#2BB36E]", warning: "bg-[#F2A516]", danger: "bg-[#FF7A8A]", neutral: "bg-[#A3ABA6]" } as const;

/** A state in run mode's always-dark top bar: a dot and a word, like StatusTag. */
export function BarStatus({ tone, title, children }: { tone: keyof typeof DOT; title?: string; children: ReactNode }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5 text-[13px] font-medium leading-none text-soft-white" title={title}>
      <span className={cn("size-2 shrink-0 rounded-full", DOT[tone])} aria-hidden />
      <span className="truncate leading-5">{children}</span>
    </span>
  );
}
