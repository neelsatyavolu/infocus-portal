export const ASSISTANT_SLOT_ID = "assistant-slot-bar";

/** Where the ✱ goes in the top bar (below 1024px). Holds its room while the button loads. */
export function AssistantSlot() {
  return <div id={ASSISTANT_SLOT_ID} className="size-10 shrink-0" />;
}
