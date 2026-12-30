import { Hand } from "lucide-react";
import { ordinal } from "@/src/lib/meetings/client/hands";
import { cn } from "@/src/lib/utils";
import { OVERLAY_CHIP } from "./overlay";

/**
 * Raised hand and queue number, for the top-left of a tile: the call's overlay chip with an amber
 * hand (fixed hex, so it reads the same over video in both themes). `compact` is for small tiles
 * and the phone self view; `plain` is the same mark without the chip, for the People list.
 */
export function HandBadge({
  position,
  compact = false,
  plain = false,
  className
}: {
  position: number;
  compact?: boolean;
  plain?: boolean;
  className?: string;
}) {
  const small = compact || plain;
  return (
    <span
      role="status"
      aria-label={`Hand raised, ${ordinal(position)} in line`}
      className={cn(
        "inline-flex items-center font-semibold",
        small ? "gap-1 text-xs" : "gap-1.5 text-sm",
        plain ? "text-foreground" : cn(OVERLAY_CHIP, compact ? "h-6 px-1.5" : "h-8 px-2.5"),
        className
      )}
    >
      <Hand className={cn(small ? "h-3.5 w-3.5" : "h-[18px] w-[18px]", plain ? "text-warning" : "text-[#F2A516]")} aria-hidden />
      {position}
    </span>
  );
}
