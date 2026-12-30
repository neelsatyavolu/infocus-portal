"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type SetStateAction
} from "react";
import { useGlide } from "@/components/kit/motion";
import { rovingIndex } from "@/components/kit/roving";
import { CountBadge } from "@/components/kit/status-tag";
import { cn } from "@/src/lib/utils";

export type CallPanelId = "people" | "chat" | "agenda";

type PanelCounts = {
  /** People in the call (the Notes participant excluded). */
  people: number;
  /** Lobby count; 0 for non-hosts. */
  waiting: number;
  unread: number;
  agendaLeft: number;
};

type PanelTabsValue = PanelCounts & {
  active: CallPanelId | null;
  select: (id: CallPanelId) => void;
  /** Marks whether the next switch came from the keyboard (focus should land on the new active tab). */
  setFocusTab: (byKeyboard: boolean) => void;
  /** True once after a keyboard switch; clears the mark. */
  takeFocusTab: () => boolean;
};

const PanelTabsContext = createContext<PanelTabsValue | null>(null);

type ChatDraft = readonly [string, Dispatch<SetStateAction<string>>];

/** Separate from the tabs value so typing re-renders only the chat box, not the tab header. */
const ChatDraftContext = createContext<ChatDraft | null>(null);

/**
 * People, Chat and Agenda as one tabbed panel. CallRoom wraps its panel area in this; TabbedPanel
 * draws the tabs and SidePanel fills the body.
 */
export function PanelTabsProvider({
  active,
  onSelect,
  counts,
  children
}: {
  active: CallPanelId | null;
  onSelect: (id: CallPanelId) => void;
  counts: PanelCounts;
  children: ReactNode;
}) {
  const focusTab = useRef(false);
  const [draft, setDraft] = useState("");
  const { people, waiting, unread, agendaLeft } = counts;
  const setFocusTab = useCallback((byKeyboard: boolean) => {
    focusTab.current = byKeyboard;
  }, []);
  const takeFocusTab = useCallback(() => {
    const wanted = focusTab.current;
    focusTab.current = false;
    return wanted;
  }, []);
  const value = useMemo(
    () => ({ active, select: onSelect, people, waiting, unread, agendaLeft, setFocusTab, takeFocusTab }),
    [active, onSelect, people, waiting, unread, agendaLeft, setFocusTab, takeFocusTab]
  );
  const chatDraft = useMemo<ChatDraft>(() => [draft, setDraft], [draft]);
  return (
    <PanelTabsContext.Provider value={value}>
      <ChatDraftContext.Provider value={chatDraft}>{children}</ChatDraftContext.Provider>
    </PanelTabsContext.Provider>
  );
}

export function usePanelTabs() {
  return useContext(PanelTabsContext);
}

/**
 * The chat box's unsent text. Inside the tabbed panel it lives in the provider, so switching to
 * People or Agenda (which unmounts ChatPanel) keeps it; outside a provider it is local state.
 */
export function useChatDraft(): ChatDraft {
  const shared = useContext(ChatDraftContext);
  const local = useState("");
  return shared ?? local;
}

export const PANEL_BODY_ID = "call-panel-body";

export function panelTabId(id: CallPanelId) {
  return `call-panel-tab-${id}`;
}

const TABS: ReadonlyArray<{ id: CallPanelId; label: string }> = [
  { id: "people", label: "People" },
  { id: "chat", label: "Chat" },
  { id: "agenda", label: "Agenda" }
];

function TabCount({ tabs, id }: { tabs: PanelTabsValue; id: CallPanelId }) {
  if (id === "people") {
    return (
      <>
        <CountBadge count={tabs.people} tone="quiet" showZero srLabel={`${tabs.people} in the call`} />
        <CountBadge count={tabs.waiting} tone="brand" srLabel={`${tabs.waiting} waiting to join`} />
      </>
    );
  }
  if (id === "chat") return <CountBadge count={tabs.unread} tone="brand" srLabel={`${tabs.unread} unread`} />;
  return <CountBadge count={tabs.agendaLeft} tone="quiet" srLabel={`${tabs.agendaLeft} left`} />;
}

/** Tabs in the panel header; the highlight glides to the active one. */
export function PanelTabList({ tabs }: { tabs: PanelTabsValue }) {
  const row = useGlide<HTMLDivElement>();
  // After a keyboard switch, move focus to the new active tab.
  const { active: activeTab, takeFocusTab } = tabs;
  useEffect(() => {
    if (!activeTab || !takeFocusTab()) return;
    document.getElementById(panelTabId(activeTab))?.focus();
  }, [activeTab, takeFocusTab]);

  function select(id: CallPanelId, byKeyboard: boolean) {
    tabs.setFocusTab(byKeyboard);
    tabs.select(id);
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const next = rovingIndex(index, event.key, TABS.map(() => false));
    if (next === null) return;
    event.preventDefault();
    select(TABS[next].id, true);
  }

  return (
    <div
      ref={row}
      role="tablist"
      aria-label="Call panels"
      className="glide flex min-w-0 items-center gap-0.5 overflow-x-auto [scrollbar-width:none]"
    >
      {TABS.map((tab, index) => {
        const active = tabs.active === tab.id;
        return (
          <button
            key={tab.id}
            id={panelTabId(tab.id)}
            type="button"
            role="tab"
            data-on={active ? "" : undefined}
            aria-selected={active}
            aria-controls={active ? PANEL_BODY_ID : undefined}
            tabIndex={active ? 0 : -1}
            // detail 0 = Enter/Space, not a pointer.
            onClick={(event: MouseEvent<HTMLButtonElement>) => select(tab.id, event.detail === 0)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={cn(
              "inline-flex h-control shrink-0 items-center gap-1.5 rounded-md px-2.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
              active ? "font-medium text-foreground" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {tab.label}
            <TabCount tabs={tabs} id={tab.id} />
          </button>
        );
      })}
    </div>
  );
}
