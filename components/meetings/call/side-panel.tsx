"use client";

import type { CSSProperties, ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/src/lib/utils";
import { IconButton } from "./call-button";
import { PANEL_BODY_ID, PanelTabList, panelTabId, usePanelTabs, type CallPanelId } from "./panel-tabs";
import { useVisualViewport } from "./use-call-helpers";
import { useExit } from "./use-exit";

/**
 * Right-hand card on desktop (360px with its margin); on phones a full-height sheet sized to the visual viewport,
 * so the on-screen keyboard never covers the footer (chat input). It slides in and out from the
 * edge; on its way out it no longer takes room, so the stage grows under it. With `tabs` the
 * header shows People / Chat / Agenda instead of the title.
 */
function PanelFrame({
  title,
  open,
  onClose,
  mobile,
  wide = false,
  tabs,
  keepMounted = false,
  children
}: {
  title: string;
  open: boolean;
  onClose: () => void;
  mobile: boolean;
  wide?: boolean;
  tabs?: ReactNode;
  /** Hide instead of unmounting once closed (scores typed but not saved survive). */
  keepMounted?: boolean;
  children: ReactNode;
}) {
  const viewport = useVisualViewport();
  const { gone, motion } = useExit(open);
  const sheetStyle: CSSProperties | undefined =
    mobile && viewport ? { top: viewport.top, height: viewport.height } : undefined;
  if (gone && !keepMounted) return null;

  return (
    <aside
      {...motion}
      aria-label={title}
      role={mobile ? "dialog" : undefined}
      aria-modal={mobile ? true : undefined}
      data-flip={mobile || !open ? undefined : title}
      style={sheetStyle}
      className={cn(
        "flex flex-col bg-card",
        gone && "hidden",
        mobile
          ? "sheet-bottom-motion fixed inset-x-0 top-0 z-40 h-dvh overscroll-contain pt-[env(safe-area-inset-top)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]"
          : cn(
              "sheet-right-motion my-2 mr-2 shrink-0 overflow-hidden rounded-xl data-[state=closed]:absolute data-[state=closed]:inset-y-0 data-[state=closed]:right-0",
              wide ? "w-[25.5rem]" : "w-[352px]"
            )
      )}
    >
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 px-2">
        {tabs ? (
          <>
            {/* The tabs replace the visible title; the heading stays for screen readers. */}
            <h2 className="sr-only">{title}</h2>
            {tabs}
          </>
        ) : (
          <h2 className="pl-2 text-base font-semibold text-foreground">{title}</h2>
        )}
        <IconButton size={mobile ? "touch" : "md"} label={`Close ${title.toLowerCase()}`} onClick={onClose}>
          <X />
        </IconButton>
      </header>
      {children}
    </aside>
  );
}

/** People, Chat and Agenda in one frame that stays put while they switch. */
export function TabbedPanel({
  open,
  onClose,
  mobile,
  children
}: {
  open: boolean;
  onClose: () => void;
  mobile: boolean;
  children: ReactNode;
}) {
  const tabs = usePanelTabs();
  if (!tabs) return null;
  return (
    <PanelFrame
      title={tabs.active ? panelTitle(tabs.active, tabs.people) : "Panel"}
      open={open}
      onClose={onClose}
      mobile={mobile}
      tabs={<PanelTabList tabs={tabs} />}
    >
      {children}
    </PanelFrame>
  );
}

function panelTitle(id: CallPanelId, people: number) {
  if (id === "people") return `People (${people})`;
  return id === "chat" ? "Chat" : "Agenda";
}

/** A panel's scrolling body and pinned footer; on its own (Grading) it brings its frame too. */
export function SidePanel({
  title,
  open = true,
  onClose,
  mobile,
  children,
  footer,
  wide = false
}: {
  title: string;
  open?: boolean;
  onClose: () => void;
  mobile: boolean;
  children: ReactNode;
  footer?: ReactNode;
  /** 416px on desktop (with its margin) instead of 360 (the grading panel's score table). */
  wide?: boolean;
}) {
  const activeTab = usePanelTabs()?.active ?? null;
  const content = (
    <>
      <div
        key={activeTab}
        id={activeTab ? PANEL_BODY_ID : undefined}
        role={activeTab ? "tabpanel" : undefined}
        aria-labelledby={activeTab ? panelTabId(activeTab) : undefined}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
      >
        {children}
      </div>
      {footer ? <div className={cn("shrink-0 p-4", mobile && "pb-[max(1rem,env(safe-area-inset-bottom))]")}>{footer}</div> : null}
    </>
  );
  if (activeTab) return content;
  return (
    <PanelFrame title={title} open={open} onClose={onClose} mobile={mobile} wide={wide} keepMounted>
      {content}
    </PanelFrame>
  );
}
