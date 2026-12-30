"use client";

import { useRef, type KeyboardEvent } from "react";
import { X } from "lucide-react";
import { useGlide } from "@/components/kit/motion";
import { CountBadge, StatusDot } from "@/components/kit/status-tag";
import { Button } from "@/components/ui/button";
import { cn } from "@/src/lib/utils";

export type PanelMode = "assistant" | "messages";

const TABS: Array<{ id: PanelMode; label: string }> = [
  { id: "assistant", label: "Assistant" },
  { id: "messages", label: "Messages" }
];

export function panelTabId(idPrefix: string, mode: PanelMode) {
  return `${idPrefix}-tab-${mode}`;
}

export function panelPaneId(idPrefix: string, mode: PanelMode) {
  return `${idPrefix}-pane-${mode}`;
}

/**
 * The panel’s header row: mode switcher on the left, Clear and Close
 * on the right.
 */
export function PanelHeader({
  idPrefix,
  mode,
  onModeChange,
  unread,
  assistantNews,
  canClear,
  clearDisabled,
  onClear,
  onClose,
  touch,
  safeAreaTop
}: {
  idPrefix: string;
  mode: PanelMode;
  /** `via` says how the tab was picked: Arrow/Home/End keys keep focus on the tabs. */
  onModeChange: (mode: PanelMode, via: "click" | "keys") => void;
  unread: number;
  /** A reply landed while you were away from the Assistant tab. */
  assistantNews: boolean;
  canClear: boolean;
  clearDisabled: boolean;
  onClear: () => void;
  onClose: () => void;
  touch: boolean;
  safeAreaTop: boolean;
}) {
  const tabsRef = useGlide<HTMLDivElement>();
  const tabRefs = useRef<Record<PanelMode, HTMLButtonElement | null>>({ assistant: null, messages: null });

  function onTabKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const index = TABS.findIndex((tab) => tab.id === mode);
    let next: number | null = null;
    if (event.key === "ArrowRight") next = (index + 1) % TABS.length;
    if (event.key === "ArrowLeft") next = (index - 1 + TABS.length) % TABS.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = TABS.length - 1;
    if (next === null) {
      return;
    }
    event.preventDefault();
    const target = TABS[next].id;
    onModeChange(target, "keys");
    tabRefs.current[target]?.focus();
  }

  const controlSize = touch ? "h-11" : "h-control";

  return (
    <header
      className={cn(
        "box-content flex shrink-0 items-center justify-between gap-2 px-4",
        touch ? "h-16" : "h-[3.75rem]",
        safeAreaTop && "pt-[env(safe-area-inset-top)]"
      )}
    >
      {/* Narrow phones (320px) with a 99+ count scroll the tabs instead of sliding them under Clear. */}
      <div
        ref={tabsRef}
        role="tablist"
        aria-label="Assistant and Messages"
        className="glide flex min-w-0 items-center overflow-x-auto rounded-lg bg-fill p-1 [--glide-bg:var(--raised)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {TABS.map((tab) => {
          const active = mode === tab.id;
          return (
            <button
              key={tab.id}
              ref={(node) => {
                tabRefs.current[tab.id] = node;
              }}
              type="button"
              role="tab"
              id={panelTabId(idPrefix, tab.id)}
              aria-selected={active}
              aria-controls={panelPaneId(idPrefix, tab.id)}
              data-on={active ? "" : undefined}
              tabIndex={active ? 0 : -1}
              onClick={() => onModeChange(tab.id, "click")}
              onKeyDown={onTabKeyDown}
              className={cn(
                "inline-flex shrink-0 items-center gap-2 rounded-md px-3.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                touch ? "h-10" : "h-8",
                active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {tab.label}
              {tab.id === "messages" ? (
                <CountBadge count={unread} srLabel={`${unread} unread`} />
              ) : assistantNews ? (
                <StatusDot tone="new" label="New reply" />
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="-mr-2 flex shrink-0 items-center gap-1">
        {canClear ? (
          <Button
            type="button"
            variant="ghost"
            onClick={onClear}
            disabled={clearDisabled}
            title="Clear conversation"
            className={cn("px-3 text-subtle", controlSize)}
          >
            Clear
          </Button>
        ) : null}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onClose}
          aria-label="Close assistant"
          className={cn("text-subtle", controlSize, touch ? "w-11" : "w-control")}
        >
          <X aria-hidden />
        </Button>
      </div>
    </header>
  );
}
