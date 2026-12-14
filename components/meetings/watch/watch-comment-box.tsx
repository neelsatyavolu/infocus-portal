"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useMediaQuery } from "@/components/kit/remembered-state";
import { createValueStore } from "@/components/review-playhead";
import { CommentComposer } from "@/components/review/comment-composer";
import { formatWatchTime } from "@/src/lib/meetings/client/watch-sync";
import { DEFAULT_REVIEW_FPS, frameNumberFromSeconds } from "@/src/lib/timecode";

/**
 * Under the watch-together player while an Initial Cut plays: the review page's comment box. A
 * comment lands on that version at the shared playhead, exactly as if it was left on the review
 * page (same API and access rules).
 */
export function WatchCommentBox({ versionId, time }: { versionId: string; time: number }) {
  const [playhead] = useState(() => createValueStore(0));
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const touch = useMediaQuery("(pointer: coarse)", false);

  useEffect(() => {
    playhead.set(time);
  }, [playhead, time]);

  const send = async () => {
    const text = body.trim();
    if (!text || sending) return;
    const at = Math.max(0, playhead.get());
    setSending(true);
    try {
      const response = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mediaVersionId: versionId,
          targetType: "TIMECODE",
          timeSeconds: at,
          frameNumber: frameNumberFromSeconds(at, DEFAULT_REVIEW_FPS),
          body: text
        })
      });
      if (!response.ok) throw new Error(response.status === 403 ? "FORBIDDEN" : "FAILED");
      setBody("");
      toast.success(`Comment added at ${formatWatchTime(at)}`);
    } catch (error) {
      toast.error(
        error instanceof Error && error.message === "FORBIDDEN" ? "You can't comment on this cut." : "Could not send comment."
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <CommentComposer
      kind="timeline"
      isImageReview={false}
      pin={null}
      playhead={playhead}
      value={body}
      onChange={setBody}
      onSend={() => void send()}
      sending={sending}
      primary={false}
      touch={touch}
      avoidLauncher={false}
    />
  );
}
