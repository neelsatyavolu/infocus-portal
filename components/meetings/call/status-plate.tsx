import type { ReactNode } from "react";
import { ActionBar } from "@/components/kit/action-bar";
import { StatusPlate } from "@/components/kit/status-plate";
import { cn } from "@/src/lib/utils";

/**
 * Every whole-screen state around a call (joining, opens-at, lobby, denied, the end screens, the
 * crash screen, "no producer meeting", the link-preview page) is the kit StatusPlate, so it
 * matches the Portal's other standalone screens (access denied, errors). This wrapper adds only
 * what the call needs around it: the page background, the safe areas (the iPhone app runs
 * edge to edge), an optional muted context line, and the kit's touch-size action row (full width
 * on phones), primary last.
 * Server-safe: no hooks, so route files (page.tsx, error.tsx, the preview page) use it too.
 */
export function CallPlate({
  tag,
  title,
  body,
  context,
  children,
  actions,
  ariaLive = false
}: {
  /** A StatusTag above the title, when it says more than the title does. */
  tag?: ReactNode;
  title: ReactNode;
  body?: ReactNode;
  /** Small muted line under the body (the meeting's name in the lobby). */
  context?: ReactNode;
  /** Data block (countdown, error detail). */
  children?: ReactNode;
  actions?: ReactNode;
  /** Announce changes (every call screen: lobby, joining, opens-at, the end screens). */
  ariaLive?: boolean;
}) {
  const words =
    body || context ? (
      <>
        {body ? <p>{body}</p> : null}
        {context ? <p className="mt-1 truncate text-[13px] text-muted-foreground">{context}</p> : null}
      </>
    ) : undefined;
  const block =
    children || actions ? (
      <>
        {children}
        {actions ? (
          // The kit puts its own actions 24px under the words; the data slot already adds 20px.
          <ActionBar size="touch" fullWidthOnPhone className={cn(children ? "mt-6" : "mt-1")}>
            {actions}
          </ActionBar>
        ) : null}
      </>
    ) : undefined;
  return (
    <main className="flex min-h-dvh flex-col bg-background pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)]">
      <StatusPlate tag={tag} title={title} body={words} ariaLive={ariaLive} fullHeight={false} className="flex-1">
        {block}
      </StatusPlate>
    </main>
  );
}

/** The plate's data block: a well with an optional label (Opens in). */
export function PlateData({ label, children, className }: { label?: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-lg bg-well p-4", className)}>
      {label ? <p className="text-[13px] font-medium leading-none text-muted-foreground">{label}</p> : null}
      <div className={cn(label && "mt-2")}>{children}</div>
    </div>
  );
}
