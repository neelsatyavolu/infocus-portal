/** Where the ✱ goes: the top bar below 1024px, the sidebar from there. Both hold its room while it loads. */
export const ASSISTANT_SLOTS = { bar: "assistant-slot-bar", sidebar: "assistant-slot-sidebar" } as const;

export function AssistantSlot({ place }: { place: keyof typeof ASSISTANT_SLOTS }) {
  return <div id={ASSISTANT_SLOTS[place]} className={place === "bar" ? "size-10 shrink-0" : "h-8"} />;
}
