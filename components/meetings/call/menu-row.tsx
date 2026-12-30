"use client";

import type { ReactNode } from "react";
import { cn } from "@/src/lib/utils";

/**
 * One row recipe for the call's menus (Share, More, React live in the same family): 44px rows,
 * 16px icons, a title and an optional 13px detail line, a quiet fill on hover and keyboard focus.
 */
const MENU_ROW =
  "flex min-h-11 w-full gap-3 rounded-md px-3 py-2 text-left text-sm text-foreground transition-colors hover:bg-fill focus-visible:bg-fill focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0";

export const MENU_SURFACE = 
  "pop-motion z-50 rounded-lg bg-popover p-1.5 text-sm shadow-float outline-none [--pop-origin:var(--radix-popover-content-transform-origin)]";

export function MenuRow({
  icon,
  title,
  detail,
  onSelect
}: {
  icon: ReactNode;
  title: string;
  detail?: string;
  onSelect: () => void;
}) {
  return (
    <button type="button" className={cn(MENU_ROW, detail ? "items-start [&_svg]:mt-0.5" : "items-center")} onClick={onSelect}>
      {icon}
      <span className="min-w-0 flex-1">
        <span className="block">{title}</span>
        {detail ? <span className="block text-[13px] text-muted-foreground">{detail}</span> : null}
      </span>
    </button>
  );
}

/** Label above a group of menu rows (Layout, Shortcuts). */
export function MenuLabel({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <p id={id} className="px-3 pb-1 pt-2 text-[13px] font-medium leading-none text-muted-foreground">
      {children}
    </p>
  );
}

export function MenuDivider() {
  return <div aria-hidden className="mx-3 my-1.5 h-px bg-border" />;
}
