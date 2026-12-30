"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { errorMessage, send } from "@/components/applications/api";
import { Panel } from "@/components/kit/panel";
import { StatusTag } from "@/components/kit/status-tag";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AI_DETECTION_MIN_WORDS } from "@/src/lib/applications/ai-detection";
import { SmoothHeight } from "@/components/public-entry/motion";

type Status = { connected: boolean; email: string | null };

/** The Pangram login the AI-writing check signs in with. One login for every round; the password never comes back. */
export function PangramSettings({ initial, readOnly }: { initial: Status; readOnly: boolean }) {
  const [status, setStatus] = useState(initial);
  const [editing, setEditing] = useState(!initial.connected);
  const [email, setEmail] = useState(initial.email ?? "");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    try {
      const next = await send<Status>("/api/applications/pangram", "PUT", { email, password });
      setStatus(next);
      setPassword("");
      setEditing(false);
      toast.success("Pangram login saved. New submissions get checked automatically.");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm("Remove the Pangram login? New submissions stop getting AI-writing scores.")) return;
    setBusy(true);
    try {
      setStatus(await send<Status>("/api/applications/pangram", "DELETE"));
      setEditing(true);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel
      title="AI-writing check"
      status={status.connected ? <StatusTag tone="success">Pangram connected</StatusTag> : <StatusTag tone="muted">Off</StatusTag>}
      description={`Pangram scores every answer over ${AI_DETECTION_MIN_WORDS} words when an application is submitted, using this login's dashboard credits (1 per 100 words). One login for all rounds. Reviewers see the score on each answer; applicants never do.`}
    >
      <SmoothHeight>
      {editing && !readOnly ? (
        <form onSubmit={(event) => void save(event)} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <div className="space-y-1.5">
            <Label htmlFor="pangram-email">Pangram email</Label>
            <Input id="pangram-email" type="email" autoComplete="off" required value={email} onChange={(event) => setEmail(event.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pangram-password">Password</Label>
            <Input id="pangram-password" type="password" autoComplete="new-password" required value={password} onChange={(event) => setPassword(event.target.value)} />
          </div>
          <div className="flex gap-2">
            <Button type="submit" className="h-field" disabled={busy}>
              {busy ? "Checking…" : "Save login"}
            </Button>
            {status.connected ? (
              <Button type="button" className="h-field" variant="ghost" disabled={busy} onClick={() => setEditing(false)}>
                Cancel
              </Button>
            ) : null}
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span>{status.connected ? <>Signed in as <span className="font-medium">{status.email}</span></> : "No Pangram login saved."}</span>
          {readOnly ? null : (
            <div className="flex gap-2">
              <Button size="sm" variant="outline" disabled={busy} onClick={() => setEditing(true)}>
                Change login
              </Button>
              <Button size="sm" variant="destructive-quiet" disabled={busy} onClick={() => void remove()}>
                Remove
              </Button>
            </div>
          )}
        </div>
      )}
      </SmoothHeight>
    </Panel>
  );
}
