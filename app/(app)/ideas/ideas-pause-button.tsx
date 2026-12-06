"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Pause, Play } from "lucide-react";
import { toast } from "sonner";
import { Spinner } from "@/components/kit/spinner";
import { Button } from "@/components/ui/button";

/** Execs only: pause or resume the every-2-days story-ideas lookup. Past sets stay readable. */
export function IdeasPauseButton({ paused }: { paused: boolean }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);

  async function toggle() {
    setSaving(true);
    try {
      const response = await fetch("/api/ideas/pause", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paused: !paused })
      });
      const body = (await response.json().catch(() => ({}))) as { error?: { message?: string } };
      if (!response.ok) throw new Error(body.error?.message ?? "Could not change the ideas lookup.");
      toast.success(paused ? "Story ideas resumed." : "Story ideas paused. No new sets until you resume.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not change the ideas lookup.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      disabled={saving}
      title={paused ? "Start looking up new story ideas again" : "Stop looking up new story ideas until resumed"}
      onClick={() => void toggle()}
    >
      {saving ? <Spinner /> : paused ? <Play aria-hidden /> : <Pause aria-hidden />}
      {paused ? "Resume ideas" : "Pause ideas"}
    </Button>
  );
}
