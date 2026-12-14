"use client";

import { useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
import { toast } from "sonner";
import { Panel } from "@/components/kit/panel";
import { Spinner } from "@/components/kit/spinner";
import { StatusTag } from "@/components/kit/status-tag";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MAX_CYCLE_GRADE_FEEDBACK, normalizeCycleGradeFeedback } from "@/src/lib/package-cycle-grades";

/** Typing pauses this long before the draft goes up for the others to see. */
const AUTOSAVE_MS = 700;

type SyncState = "synced" | "typing" | "saving" | "failed";

const PUBLISHED_MEANWHILE =
  "Grades were just published, so this wasn't saved on its own. Press Save feedback to change what students see.";

/** `autosave`: the server refuses once grades are published (409), so a draft never reaches students. */
async function postFeedback(rowId: string, feedback: string, autosave: boolean) {
  const response = await fetch("/api/package-cycle/grade/feedback", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ rowId, feedback, ...(autosave ? { onlyIfUnpublished: true } : {}) })
  });
  if (!response.ok) {
    if (autosave && response.status === 409) throw new Error(PUBLISHED_MEANWHILE);
    const payload = (await response.json().catch(() => ({}))) as { error?: { message?: string } };
    throw new Error(payload.error?.message ?? "Could not save feedback.");
  }
}

function syncLabel(state: SyncState, published: boolean) {
  if (state === "saving") return "Saving…";
  if (state === "failed") return "Not saved. Try Save feedback.";
  if (published) return state === "typing" ? "Unsaved changes" : "Saved";
  return state === "typing" ? "Typing…" : "Live for everyone in the call";
}

/**
 * The group's cycle grade feedback, typed together in a grading session. Before grades are
 * published, typing saves itself after a short pause and the others pick it up on their next
 * refresh (students can't see it yet). Once published, saving changes what students read, so
 * only Save feedback saves. An edit from someone else replaces this box only while it has no
 * unsaved typing of its own. Keyed by package (rowId) by the caller.
 */
export function LiveFeedbackCard({
  rowId,
  remote,
  remoteStartedAt,
  published,
  publishing,
  publishPrimary,
  onPublish
}: {
  rowId: string;
  /** The saved feedback from the latest refresh. */
  remote: string;
  /** When that refresh was requested: older than our last save means it may predate it. */
  remoteStartedAt: number;
  published: boolean;
  publishing: boolean;
  publishPrimary: boolean;
  onPublish: (feedback: string) => void;
}) {
  const [text, setText] = useState(remote);
  /** The saved value this box last matched (normalized). */
  const [base, setBase] = useState(normalizeCycleGradeFeedback(remote));
  const [seenLoad, setSeenLoad] = useState(remoteStartedAt);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  /** When our last save started or finished: a refresh requested before then may predate it. */
  const [lastSaveAt, setLastSaveAt] = useState(0);
  const dirty = normalizeCycleGradeFeedback(text) !== base;

  // Each refresh: take someone else's saved edit unless we have unsaved typing of our own.
  if (remoteStartedAt !== seenLoad) {
    setSeenLoad(remoteStartedAt);
    const saved = normalizeCycleGradeFeedback(remote);
    if (normalizeCycleGradeFeedback(text) === saved) {
      // Already what this box says (our save, or Publish grades saved it).
      if (base !== saved) setBase(saved);
    } else if (remoteStartedAt > lastSaveAt && !dirty && !saving) {
      setText(remote);
      setBase(saved);
    }
  }

  async function save(value: string, autosave: boolean) {
    setSaving(true);
    setLastSaveAt(Date.now());
    try {
      await postFeedback(rowId, value, autosave);
      // Typing that went on during the save stays dirty against this base, so it saves next.
      setBase(normalizeCycleGradeFeedback(value));
      setFailed(false);
      if (!autosave) toast.success("Feedback saved.");
    } catch (error) {
      setFailed(true);
      toast.error(error instanceof Error ? error.message : "Could not save feedback.");
    } finally {
      setLastSaveAt(Date.now());
      setSaving(false);
    }
  }

  // Autosave while unpublished: one save per pause in typing (a failure waits for the next keystroke).
  const autosave = !published && !publishing && dirty && !saving && !failed;
  useEffect(() => {
    if (!autosave) return;
    const timer = setTimeout(() => void save(text, true), AUTOSAVE_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- save is recreated each render; the timer restarts per keystroke
  }, [autosave, text]);

  // Someone pressed Next (or the panel closed for good) mid-sentence: send what was typed.
  const unsent = useRef<string | null>(null);
  useEffect(() => {
    unsent.current = !published && dirty && !failed ? text : null;
  }, [published, dirty, failed, text]);
  useEffect(
    () => () => {
      if (unsent.current !== null) void postFeedback(rowId, unsent.current, true).catch(() => undefined);
    },
    [rowId]
  );

  const state: SyncState = saving ? "saving" : failed ? "failed" : dirty ? "typing" : "synced";
  const busy = saving || publishing;
  return (
    <Panel
      title="Group feedback"
      titleAs="h3"
      status={<StatusTag tone={published ? "success" : "neutral"}>{published ? "Published" : "Hidden"}</StatusTag>}
      description="One note for the whole group. Anyone in the call can type here."
      padding="md"
      footer={
        <>
          <span className="min-w-0" role="status">
            {syncLabel(state, published)}
          </span>
          <div className="flex flex-wrap items-center gap-2 *:h-9">
            <span className="inline-flex items-center font-mono-broadcast text-xs tabular-nums">
              {text.length}/{MAX_CYCLE_GRADE_FEEDBACK}
            </span>
            <Button type="button" variant="outline" disabled={busy || !dirty} onClick={() => void save(text, false)}>
              {saving ? <Spinner /> : null}
              Save feedback
            </Button>
            {published ? null : (
              <Button type="button" variant={publishPrimary ? "default" : "outline"} disabled={busy} onClick={() => onPublish(text)}>
                {publishing ? <Spinner /> : <Send aria-hidden />}
                Publish grades
              </Button>
            )}
          </div>
        </>
      }
    >
      <Textarea
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setFailed(false);
        }}
        maxLength={MAX_CYCLE_GRADE_FEEDBACK}
        rows={6}
        aria-label="Group feedback"
        placeholder="Feedback for this group's cycle grade…"
        className="resize-y"
      />
    </Panel>
  );
}
