"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ASSISTANT_SLOTS } from "@/components/assistant/assistant-slot";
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

function useLauncherSlot() {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const place = () => setSlot(document.getElementById(desktop.matches ? ASSISTANT_SLOTS.sidebar : ASSISTANT_SLOTS.bar));
    place();
    desktop.addEventListener("change", place);
    return () => desktop.removeEventListener("change", place);
  }, []);
  return slot;
}

/**
 * Assistant and Messages: the ✱ button in the navigation (AssistantSlot) and the panel it opens in
 * the bottom-right corner. The button never floats over the page, so bars and docks need no gap for it.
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
  const slot = useLauncherSlot();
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

  return (
    <>
      {slot ? createPortal(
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
            "relative flex size-full items-center justify-center gap-2 rounded-md text-sm font-medium tracking-[-0.01em] text-foreground transition-colors hover:bg-well focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring lg:text-subtle lg:hover:text-foreground xl:justify-start xl:px-2",
            open && "bg-selected hover:bg-selected"
          )}
        >
          <span aria-hidden className="grid size-[17px] shrink-0 place-items-center text-[20px] leading-none">✱</span>
          <span aria-hidden className="max-xl:hidden">Assistant</span>
          {unread > 0 ? (
            <CountBadge count={unread} tone="brand" className="max-xl:absolute max-xl:right-0 max-xl:top-0 xl:ml-auto" />
          ) : assistantNews ? (
            <StatusDot size={8} className="max-xl:absolute max-xl:right-1.5 max-xl:top-1.5 xl:ml-auto" />
          ) : null}
        </button>,
        slot
      ) : null}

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
