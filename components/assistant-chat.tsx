"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ASSISTANT_SLOT_ID } from "@/components/assistant/assistant-slot";
import { CountBadge, StatusDot } from "@/components/kit/status-tag";
import type { AssistantAudience } from "@/src/lib/assistant-access";
import { cn } from "@/src/lib/utils";

const UNREAD_POLL_MS = 30_000;
const PANEL_ID = "portal-assistant-panel";

const loadAssistantPanel = () => import("@/components/assistant-panel");

// The panel (chat, cards, Messages) only loads once someone opens it, so it stays out of the
// shell bundle every page loads. Hovering or focusing the launcher starts the download early.
const AssistantPanel = dynamic(() => loadAssistantPanel().then((m) => m.AssistantPanel), { ssr: false });

function preloadAssistantPanel() {
  void loadAssistantPanel().catch(() => {
    // The click retries the download.
  });
}

/** Below 1024px the button sits in the top bar's slot; from there it floats, so this is null. Undefined until known. */
function useBarSlot() {
  const [slot, setSlot] = useState<HTMLElement | null | undefined>(undefined);
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const place = () => setSlot(desktop.matches ? null : document.getElementById(ASSISTANT_SLOT_ID));
    place();
    desktop.addEventListener("change", place);
    return () => desktop.removeEventListener("change", place);
  }, []);
  return slot;
}

/**
 * Assistant and Messages: the ✱ button and the panel it opens in the bottom-right corner. From
 * 1024px the button is a circle floating in that corner, and the page leaves room for it: bottom
 * padding in app-shell.tsx, and right gutters on bars that stick to the bottom (StickyActionBar,
 * the PA script, the review composer, the upload toast). Below that it is in the top bar.
 */
export function AssistantChat({
  canMutate = false,
  audience = "member"
}: {
  canMutate?: boolean;
  audience?: AssistantAudience;
}) {
  const [open, setOpen] = useState(false);
  // Stays true after the first open so the conversation survives closing the panel.
  const [panelMounted, setPanelMounted] = useState(false);
  const [unread, setUnread] = useState(0);
  // An assistant reply landed while you were away from the Assistant tab.
  const [assistantNews, setAssistantNews] = useState(false);
  // While Messages is on screen its inbox poll already reports the unread count.
  const messagesPollingRef = useRef(false);
  const slot = useBarSlot();
  const launcherRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(false);

  const closePanel = useCallback(() => setOpen(false), []);
  const setMessagesPolling = useCallback((active: boolean) => {
    messagesPollingRef.current = active;
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function tick() {
      try {
        const response = await fetch("/api/hub-chat/unread");
        const payload = (await response.json()) as { data?: { unreadCount?: number } };
        if (!cancelled && response.ok) {
          setUnread(payload.data?.unreadCount ?? 0);
        }
      } catch {
        // Badge stays at the last known count.
      }
    }
    // Background tabs stop polling; the badge refreshes as soon as the tab is back.
    const tickIfVisible = () => {
      if (document.visibilityState === "visible" && !messagesPollingRef.current) {
        void tick();
      }
    };
    tickIfVisible();
    const interval = window.setInterval(tickIfVisible, UNREAD_POLL_MS);
    document.addEventListener("visibilitychange", tickIfVisible);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", tickIfVisible);
    };
  }, []);

  // Closing hands focus back to the ✱, unless the reader already put it somewhere else.
  useEffect(() => {
    const wasOpen = wasOpenRef.current;
    wasOpenRef.current = open;
    if (!wasOpen || open) {
      return;
    }
    const frame = window.requestAnimationFrame(() => {
      const active = document.activeElement;
      if (!active || active === document.body || active.closest(`#${CSS.escape(PANEL_ID)}`)) {
        launcherRef.current?.focus();
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open]);

  const label = [
    "Portal assistant",
    unread > 0 ? `${unread} unread messages` : null,
    assistantNews ? "new assistant reply" : null
  ]
    .filter(Boolean)
    .join(", ");

  const floating = slot === null;
  const launcher = (
    <button
      ref={launcherRef}
      type="button"
      onClick={() => {
        setPanelMounted(true);
        setOpen((current) => !current);
      }}
      onPointerEnter={preloadAssistantPanel}
      onFocus={preloadAssistantPanel}
      aria-label={label}
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-controls={open ? PANEL_ID : undefined}
      title="Assistant and Messages"
      className={cn(
        "grid place-items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        floating
          ? "fixed bottom-5 right-5 z-50 size-12 rounded-full bg-primary text-primary-foreground shadow-float transition-[scale,opacity,visibility] duration-200 ease-out focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-safe:hover:scale-105 motion-safe:active:scale-95"
          : "relative size-full rounded-md text-foreground transition-colors hover:bg-well",
        // The open panel covers the corner, so the circle steps aside until it closes.
        open && (floating ? "invisible scale-95 opacity-0" : "bg-selected hover:bg-selected")
      )}
    >
      <span aria-hidden className={cn("leading-none", floating ? "text-[22px]" : "text-[20px]")}>✱</span>
      {unread > 0 ? (
        <CountBadge
          count={unread}
          tone="brand"
          className={cn("absolute", floating ? "-right-1 -top-1 bg-accent text-accent-foreground ring-2 ring-background" : "right-0 top-0")}
        />
      ) : assistantNews ? (
        <StatusDot size={8} className={cn("absolute", floating ? "right-0 top-0 ring-2 ring-background" : "right-1.5 top-1.5")} />
      ) : null}
    </button>
  );

  return (
    <>
      {slot ? createPortal(launcher, slot) : slot === null ? launcher : null}

      {panelMounted ? (
        <AssistantPanel
          open={open}
          onClose={closePanel}
          unread={unread}
          onUnread={setUnread}
          onMessagesPolling={setMessagesPolling}
          onAssistantNews={setAssistantNews}
          canMutate={canMutate}
          audience={audience}
          panelId={PANEL_ID}
        />
      ) : null}
    </>
  );
}
