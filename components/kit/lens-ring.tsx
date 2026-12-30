import { cn } from "@/src/lib/utils";

/** The logo's lens barrel (DESIGN.md: the ring shows progress and loading). r = 14 in a 32 box. */
const LENGTH = 88;

/**
 * The lens ring closed by `value` (0–1): 0 is an open ring, 1 is full. For stage and approval
 * progress at a glance. Decorative; put the words beside it.
 */
export function LensRing({ value, className }: { value: number; className?: string }) {
  const share = Math.max(0, Math.min(1, value));
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden className={cn("size-4 shrink-0 -rotate-90", className)}>
      <circle cx="16" cy="16" r="14" stroke="currentColor" strokeOpacity={0.28} strokeWidth="4" />
      {share > 0 ? (
        <circle
          cx="16"
          cy="16"
          r="14"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={`${share * LENGTH} ${LENGTH}`}
        />
      ) : null}
    </svg>
  );
}

/** Work is running: the ring closes around, then opens. Sized like an icon (16px by default). */
export function LensSpinner({ className, ...props }: { className?: string; "aria-hidden"?: boolean | "true"; "aria-label"?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden={props["aria-label"] ? undefined : true} {...props} className={cn("size-4 shrink-0 -rotate-90", className)}>
      <circle cx="16" cy="16" r="14" stroke="currentColor" strokeOpacity={0.28} strokeWidth="4" />
      <circle
        cx="16"
        cy="16"
        r="14"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray={LENGTH}
        className="animate-[lens-close_1.5s_ease-in-out_infinite]"
      />
    </svg>
  );
}
