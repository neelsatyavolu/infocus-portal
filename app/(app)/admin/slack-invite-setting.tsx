"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Skeleton } from "@/components/kit/skeleton";
import { SettingsPanel, SettingsRow } from "@/components/settings-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ProgramConfig } from "@/src/lib/program-config";
import { errorText } from "./admin-types";
import type { AdminConfiguration } from "./use-admin-configuration";

const SAVE_ERROR = "Could not save the Slack invite.";

/** Admin → People: the invite link behind Join Slack on Announcements. Saving it empty removes the button. */
export function SlackInviteSetting({ configuration }: { configuration: AdminConfiguration }) {
  const { config, setConfig, state } = configuration;
  /** What's typed, or null while it matches what's saved. */
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const saved = config?.slackInviteUrl ?? "";
  const value = draft ?? saved;
  const dirty = value.trim() !== saved;

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!dirty || saving) return;
    setSaving(true);
    try {
      const response = await fetch("/api/platform/program-config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slackInviteUrl: value.trim() || null })
      });
      const body = (await response.json().catch(() => ({}))) as { data?: ProgramConfig; error?: { message?: string } };
      if (!response.ok || !body.data) throw new Error(body.error?.message ?? SAVE_ERROR);
      setConfig(body.data);
      setDraft(null);
      toast.success(body.data.slackInviteUrl ? "Slack invite saved." : "Slack invite removed.");
    } catch (error) {
      toast.error(errorText(error, SAVE_ERROR));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div id="slack-invite" className="scroll-mt-24">
      <SettingsPanel>
        <SettingsRow
          title="Slack invite link"
          description="Everyone signed in sees it as Join Slack on Announcements. Slack links can expire, so paste a new one here when it does. Leave it empty to hide the button."
          htmlFor={config ? "slack-invite-url" : undefined}
        >
          {config ? (
            <form onSubmit={(event) => void save(event)} className="flex w-full items-center gap-2 sm:w-80 @4xl:w-[26rem]">
              <Input
                id="slack-invite-url"
                type="url"
                inputMode="url"
                autoComplete="off"
                placeholder="https://join.slack.com/t/…"
                value={value}
                onChange={(event) => setDraft(event.target.value)}
                disabled={saving}
                className="min-w-0 flex-1"
              />
              <Button type="submit" variant="outline" className="h-field" disabled={!dirty || saving}>
                {saving ? "Saving…" : "Save"}
              </Button>
            </form>
          ) : state === "error" ? (
            <p className="text-[13px] text-danger">Couldn&apos;t load the Slack invite.</p>
          ) : (
            <Skeleton className="h-field w-full sm:w-80 @4xl:w-[26rem]" />
          )}
        </SettingsRow>
      </SettingsPanel>
    </div>
  );
}
