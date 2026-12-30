"use client";

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/src/lib/utils";

/**
 * Call controls: rounded square buttons (DESIGN.md §10: circles are only for avatars and status dots).
 * One family on every bar: 48px on desktop, 44px on phones (`compact`), 20px icons.
 *   on      = the quiet fill on the call bars (follows the theme), or translucent dark with Soft
 *             White over video (`surface="video"`, the pre-join preview)
 *   off     = the same button with a slashed icon in the Danger text color (a device is off)
 *   active  = the primary fill (hand raised, presenting)
 * Focus: a 2px offset ring for keyboard focus only (focus-visible), never after a click.
 */
export type CallButtonState = "on" | "off" | "active";
export type CallSurface = "bar" | "video";
type TooltipSide = "top" | "left";

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

const PLATE: Record<CallSurface, string> = {
  bar: "bg-fill text-foreground hover:bg-fill-hover",
  video: "bg-[#0F110F]/70 text-[var(--soft-white)] hover:bg-[#0F110F]/85"
};

/** Over video the fixed Danger on dark hex, so it reads on video in both themes. */
const OFF: Record<CallSurface, string> = {
  bar: "bg-fill text-danger hover:bg-fill-hover",
  video: "bg-[#0F110F]/70 text-[#FF7A8A] hover:bg-[#0F110F]/85"
};

function stateClass(state: CallButtonState, surface: CallSurface) {
  if (state === "off") return OFF[surface];
  if (state === "active") return "bg-primary text-primary-foreground hover:bg-primary/85";
  return PLATE[surface];
}

const SQUARE = { regular: "h-12 w-12", compact: "h-11 w-11" } as const;

type BaseProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  /** Shown in the tooltip after the label, e.g. "⌘D" (see shortcutLabel). */
  shortcut?: string;
  /** A CountBadge: on the corner, or inline in a PanelToggle. */
  badge?: ReactNode;
  /**
   * What the badge says, in words ("3 unread"). The button's aria-label replaces its contents, so
   * the badge's own screen-reader text is never read; this is added to the name instead (the
   * tooltip keeps the short label).
   */
  srDetail?: string;
  tooltipSide?: TooltipSide;
};

function accessibleName(label: string, srDetail: string | undefined) {
  return srDetail ? `${label}, ${srDetail}` : label;
}

function Corner({ badge }: { badge: ReactNode }) {
  if (badge === undefined || badge === null || badge === false) return null;
  return <span className="pointer-events-none absolute -right-1.5 -top-1.5 flex">{badge}</span>;
}

export function WithTooltip({
  label,
  shortcut,
  side = "top",
  children
}: {
  label: string;
  shortcut?: string;
  side?: TooltipSide;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side={side} className="flex items-center gap-2">
        {label}
        {shortcut ? <kbd className="font-mono text-[11px] opacity-70">{shortcut}</kbd> : null}
      </TooltipContent>
    </Tooltip>
  );
}

export const CallButton = forwardRef<
  HTMLButtonElement,
  BaseProps & { state?: CallButtonState; surface?: CallSurface; compact?: boolean }
>(function CallButton(
  { label, shortcut, badge, srDetail, tooltipSide, state = "on", surface = "bar", compact = false, className, children, ...props },
  ref
) {
  return (
    <WithTooltip label={label} shortcut={shortcut} side={tooltipSide}>
      <button
        ref={ref}
        type="button"
        aria-label={accessibleName(label, srDetail)}
        className={cn(
          "relative inline-flex shrink-0 items-center justify-center rounded-lg transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-5 [&_svg]:shrink-0",
          SQUARE[compact ? "compact" : "regular"],
          FOCUS,
          stateClass(state, surface),
          className
        )}
        {...props}
      >
        {children}
        <Corner badge={badge} />
      </button>
    </WithTooltip>
  );
});

/**
 * Opens a side panel (People, Chat, Agenda). Same height as the call buttons, plain until its
 * panel is open, with its count and badge inline.
 */
export const PanelToggle = forwardRef<HTMLButtonElement, BaseProps & { open: boolean; count?: ReactNode }>(function PanelToggle(
  { label, shortcut, badge, srDetail, tooltipSide, open, count, className, children, ...props },
  ref
) {
  return (
    <WithTooltip label={label} shortcut={shortcut} side={tooltipSide}>
      <button
        ref={ref}
        type="button"
        aria-label={accessibleName(label, srDetail)}
        aria-pressed={open}
        className={cn(
          "relative inline-flex h-12 min-w-12 shrink-0 items-center justify-center gap-2 rounded-lg px-3 text-foreground transition-colors [&_svg]:size-5 [&_svg]:shrink-0",
          open ? "bg-selected" : "hover:bg-fill",
          FOCUS,
          className
        )}
        {...props}
      >
        {children}
        {count !== undefined && count !== null ? (
          <span aria-hidden className="text-[13px] tabular-nums text-subtle">
            {count}
          </span>
        ) : null}
        {badge}
      </button>
    </WithTooltip>
  );
});

/** Leave: quiet destructive (Danger text on the quiet fill); a square on phones. */
export const LeaveButton = forwardRef<HTMLButtonElement, BaseProps & { compact?: boolean }>(function LeaveButton(
  { label, shortcut, tooltipSide, compact, className, children, ...props },
  ref
) {
  return (
    <WithTooltip label={label} shortcut={shortcut} side={tooltipSide}>
      <button
        ref={ref}
        type="button"
        aria-label={label}
        className={cn(
          "inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-fill text-sm font-medium text-danger transition-colors hover:bg-danger-tint [&_svg]:size-5",
          compact ? SQUARE.compact : "h-12 px-5",
          FOCUS,
          className
        )}
        {...props}
      >
        {children}
      </button>
    </WithTooltip>
  );
});

const ICON_SIZE = { sm: "h-control-sm w-control-sm", md: "h-control w-control", touch: "h-11 w-11" } as const;

/** A plain ghost icon button for panel headers and rows (38px; 44px on phones). */
export const IconButton = forwardRef<
  HTMLButtonElement,
  BaseProps & { size?: keyof typeof ICON_SIZE; tone?: "default" | "danger" }
>(function IconButton({ label, shortcut, badge, srDetail, tooltipSide, size = "md", tone = "default", className, children, ...props }, ref) {
  return (
    <WithTooltip label={label} shortcut={shortcut} side={tooltipSide}>
      <button
        ref={ref}
        type="button"
        aria-label={accessibleName(label, srDetail)}
        className={cn(
          "relative inline-flex shrink-0 items-center justify-center rounded-md transition-colors [&_svg]:size-4",
          tone === "danger"
            ? "text-muted-foreground hover:bg-danger-tint hover:text-danger"
            : "text-muted-foreground hover:bg-fill hover:text-foreground",
          ICON_SIZE[size],
          FOCUS,
          className
        )}
        {...props}
      >
        {children}
        <Corner badge={badge} />
      </button>
    </WithTooltip>
  );
});
