"use client";

import { useEffect, useRef, useState } from "react";
import { errorMessage, send } from "@/components/applications/api";
import { SaveState, type SaveStateValue } from "@/components/kit/status-tag";
import { Textarea } from "@/components/ui/textarea";
import { OVERVIEW_NOTE_MAX } from "@/src/lib/applications/desk";
import { Appear } from "@/components/public-entry/motion";

const AUTOSAVE_MS = 800;

/** A wide, short box for the reviewer's own quick take on the applicant. Only they see it; it saves as they type. */
export function OverviewNote({ applicationId, initial }: { applicationId: string; initial: string }) {
  const [text, setText] = useState(initial);
  const [state, setState] = useState<SaveStateValue>(initial ? "saved" : "idle");
  const [error, setError] = useState<string | null>(null);
  const saved = useRef(initial);

  useEffect(() => {
    if (text === saved.current) return;
    setState("dirty");
    const timer = setTimeout(() => {
      setState("saving");
      send(`/api/applications/entries/${applicationId}/overview-note`, "PUT", { text })
        .then(() => {
          saved.current = text;
          setError(null);
          setState("saved");
        })
        .catch((reason: unknown) => {
          setError(errorMessage(reason));
          setState("error");
        });
    }, AUTOSAVE_MS);
    return () => clearTimeout(timer);
  }, [applicationId, text]);

  return (
    <section className="rounded-xl bg-card p-4 md:px-6 md:py-5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={`overview-${applicationId}`} className="text-sm font-semibold">
          Your quick take <span className="font-normal text-muted-foreground">· only you see this</span>
        </label>
        <SaveState state={state} />
      </div>
      <Textarea
        id={`overview-${applicationId}`}
        rows={2}
        value={text}
        maxLength={OVERVIEW_NOTE_MAX}
        placeholder="e.g. Strong applicant with a few issues, but definitely has potential."
        onChange={(event) => setText(event.target.value)}
        className="min-h-0 resize-y"
      />
      <Appear>{error ? <p className="pt-1 text-[13px] text-danger">{error}</p> : null}</Appear>
    </section>
  );
}
