import { ChevronDown } from "lucide-react";
import { cn } from "@/src/lib/utils";

/** One toggle for each section of the asset browser. */
export function SectionBar({
  id,
  label,
  count,
  open,
  onToggle
}: {
  /** The section body's id (only referenced while it's rendered, i.e. open). */
  id: string;
  label: string;
  count: number;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="flex min-h-10 min-w-0 items-center">
      <h2 className="min-w-0">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          onClick={onToggle}
          className="-ml-1 inline-flex min-h-10 items-center gap-2 rounded-sm px-1 text-xl font-semibold tracking-tight transition-colors hover:text-brand-green focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ChevronDown aria-hidden className={cn("h-4 w-4 shrink-0 transition-transform", !open && "-rotate-90")} />
          {label}
          <span className="rounded-sm bg-brand-green/10 px-2 py-0.5 font-mono-broadcast text-[13px] font-medium tracking-normal tabular-nums text-brand-green">{count}</span>
        </button>
      </h2>
    </div>
  );
}
