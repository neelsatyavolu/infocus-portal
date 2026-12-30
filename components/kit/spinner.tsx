import { LensSpinner } from "@/components/kit/lens-ring";
import { cn } from "@/src/lib/utils";

/** Busy indicator for buttons, rows and tags. The lens ring; still under reduced motion. */
export function Spinner({
  size = "md",
  label,
  className
}: {
  /** sm: 12px (inside tags), md: 16px (inside buttons and rows). */
  size?: "sm" | "md";
  /** Read by screen readers; omit when the surrounding text already says it's busy. */
  label?: string;
  className?: string;
}) {
  return (
    <>
      <LensSpinner
        className={cn(size === "sm" ? "h-3 w-3" : "h-4 w-4", className)}
      />
      {label ? <span className="sr-only">{label}</span> : null}
    </>
  );
}
