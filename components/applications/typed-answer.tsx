"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { InlineError } from "@/components/kit/alert";
import { WritingCheck } from "@/components/applications/writing-check";
import { Textarea } from "@/components/ui/textarea";
import { editSize, isPasteInput, typingKind, type TypingKind } from "@/src/lib/applications/typing-log";

/**
 * A short answer that has to be typed here: pasting and dropping text are blocked, every edit's time
 * and size goes to the typing log, and spelling and grammar notes show underneath.
 */
export function TypedAnswer({
  id,
  value,
  describedBy,
  onChange,
  onEdit,
  onBlocked,
  footer
}: {
  id: string;
  value: string;
  describedBy: string;
  onChange: (value: string) => void;
  onEdit: (kind: TypingKind, added: number, removed: number, length: number) => void;
  /** A blocked paste changes no text, so the form has to be told to save the log. */
  onBlocked: () => void;
  /** The word count, right under the box. */
  footer: ReactNode;
}) {
  const [blocked, setBlocked] = useState(false);
  // The checker's dictionary is a big download, so it waits until the applicant is really writing.
  const [started, setStarted] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);

  function block(text: string) {
    onEdit("b", text.length, 0, value.length);
    setBlocked(true);
    onBlocked();
  }
  const latestBlock = useRef(block);
  useEffect(() => {
    latestBlock.current = block;
  });

  // Some phone keyboards insert the clipboard without a paste event. React's onBeforeInput has no
  // inputType, so this listens to the browser's own event.
  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const guard = (event: InputEvent) => {
      if (!isPasteInput(event.inputType)) return;
      event.preventDefault();
      latestBlock.current(event.data ?? event.dataTransfer?.getData("text/plain") ?? "");
    };
    element.addEventListener("beforeinput", guard);
    return () => element.removeEventListener("beforeinput", guard);
  }, []);

  function change(next: string, kind: TypingKind) {
    const { added, removed } = editSize(value, next);
    onEdit(kind, added, removed, next.length);
    setBlocked(false);
    onChange(next);
  }

  return (
    <>
      <Textarea
        ref={box}
        id={id}
        rows={8}
        value={value}
        spellCheck
        aria-describedby={describedBy}
        onFocus={() => setStarted(true)}
        onChange={(event) => change(event.target.value, typingKind((event.nativeEvent as InputEvent).inputType))}
        onPaste={(event) => {
          event.preventDefault();
          block(event.clipboardData.getData("text/plain"));
        }}
        onDrop={(event) => {
          event.preventDefault();
          block(event.dataTransfer.getData("text/plain"));
        }}
        className="min-h-44"
      />
      {blocked ? <InlineError>Pasting is turned off here. Type your answer in the box.</InlineError> : null}
      {footer}
      {started ? <WritingCheck text={value} onFix={(next) => change(next, "c")} /> : null}
    </>
  );
}
