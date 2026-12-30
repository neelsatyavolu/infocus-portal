"use client";

import { useState } from "react";
import { toast } from "sonner";
import { InlineError } from "@/components/kit/alert";
import { StatusTag } from "@/components/kit/status-tag";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { parseBulkPeople } from "@/src/lib/bulk-people";
import { errorText } from "./admin-types";
import { isUsableEmail, resolveBulkRows, rowStatus, type BulkRow } from "./bulk-add-rows";
import { searchDirectory } from "./use-google-directory";

const STATUS_LABEL = { ready: "Ready", pick: "Pick one", missing: "Needs email" } as const;
const STATUS_TONE = { ready: "success", pick: "warning", missing: "warning" } as const;

/**
 * Admin → Add person → Paste a list: names and/or emails, one per line. Names are matched in the
 * school directory when it's connected; the list is checked here, then everyone ready is added at once.
 */
export function BulkAddPanel({
  directoryConnected,
  onCancel,
  onAdded
}: {
  directoryConnected: boolean;
  onCancel: () => void;
  onAdded: () => Promise<void>;
}) {
  const [text, setText] = useState("");
  const [rows, setRows] = useState<BulkRow[] | null>(null);
  const [sendInvite, setSendInvite] = useState(true);
  const [busy, setBusy] = useState<"checking" | "adding" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function check() {
    const people = parseBulkPeople(text);
    if (people.length === 0) {
      setError("Paste at least one name or email.");
      return;
    }
    setBusy("checking");
    setError(null);
    try {
      setRows(await resolveBulkRows(people, directoryConnected ? (query) => searchDirectory(query) : null));
    } finally {
      setBusy(null);
    }
  }

  function updateRow(key: string, change: Partial<Pick<BulkRow, "name" | "email">>) {
    setRows((current) =>
      (current ?? []).map((row) => {
        if (row.key !== key) return row;
        const next = { ...row, ...change };
        return { ...next, status: rowStatus(next) };
      })
    );
  }

  function pickOption(key: string, email: string) {
    const option = rows?.find((row) => row.key === key)?.options.find((entry) => entry.email === email);
    updateRow(key, { email, ...(option?.name ? { name: option.name } : {}) });
  }

  async function addReady() {
    const ready = (rows ?? []).filter((row) => row.status === "ready" && isUsableEmail(row.email));
    if (ready.length === 0) return;
    setBusy("adding");
    setError(null);
    try {
      const response = await fetch("/api/platform/allowed-emails", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          people: ready.map((row) => ({ email: row.email.trim(), name: row.name.trim() || null })),
          sendInvite
        })
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        const message = payload?.error?.message ?? "Couldn't add the list.";
        setError(message === "Bad request" ? "One of the emails isn't valid. Fix it and try again." : message);
        return;
      }
      const left = (rows ?? []).filter((row) => !ready.includes(row));
      toast.success(`Added ${ready.length} ${ready.length === 1 ? "person" : "people"}${sendInvite ? " and sent invites" : ""}.`);
      await onAdded();
      setRows(left.length > 0 ? left : null);
      if (left.length === 0) setText("");
    } catch (caught) {
      setError(errorText(caught, "Couldn't add the list."));
    } finally {
      setBusy(null);
    }
  }

  const readyCount = rows?.filter((row) => row.status === "ready").length ?? 0;
  const waitingCount = (rows?.length ?? 0) - readyCount;

  return (
    <div className="space-y-4">
      {rows === null ? (
        <div className="space-y-2">
          <Textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            rows={8}
            autoFocus
            aria-label="People to add"
            placeholder={"One person per line:\nAbby Example\notto@example.edu\nSage Test <sage@example.edu>"}
            className="text-sm"
          />
          <p className="text-[13px] text-muted-foreground">
            {directoryConnected
              ? "Names are matched in the school directory. Rows copied from a spreadsheet work too."
              : "Each line needs an email until the school directory is connected. Rows copied from a spreadsheet work too."}
          </p>
        </div>
      ) : (
        <ul className="max-h-[50vh] divide-y divide-border overflow-y-auto rounded-lg bg-well">
          {rows.map((row) => (
            <li key={row.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 py-2.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_6rem_auto]">
              <Input value={row.name} onChange={(event) => updateRow(row.key, { name: event.target.value })} aria-label="Name" className="h-control-sm max-sm:col-span-2" />
              {row.status === "pick" || (row.options.length > 1 && row.status === "ready") ? (
                <NativeSelect value={row.email} onChange={(event) => pickOption(row.key, event.target.value)} aria-label="Which account" className="h-control-sm" wrapperClassName="max-sm:col-span-2">
                  <option value="">Pick the right account…</option>
                  {row.options.map((option) => (
                    <option key={option.email} value={option.email}>
                      {option.name ? `${option.name} · ${option.email}` : option.email}
                    </option>
                  ))}
                </NativeSelect>
              ) : (
                <Input
                  value={row.email}
                  onChange={(event) => updateRow(row.key, { email: event.target.value })}
                  placeholder="name@pausd.us"
                  aria-label="Email"
                  className="h-control-sm max-sm:col-span-2"
                />
              )}
              <StatusTag tone={STATUS_TONE[row.status]} size="sm">
                {STATUS_LABEL[row.status]}
              </StatusTag>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setRows((current) => (current ?? []).filter((entry) => entry.key !== row.key))}
                aria-label={`Remove ${row.name || row.email || "row"}`}
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}
      {rows ? (
        <Checkbox checked={sendInvite} onCheckedChange={setSendInvite} labelClassName="text-[13px] text-muted-foreground">
          Email them an invite to sign in
        </Checkbox>
      ) : null}
      {error ? <InlineError>{error}</InlineError> : null}
      <DialogFooter className="sm:items-center">
        {rows ? (
          <p className="mr-auto text-[13px] text-muted-foreground">
            {readyCount} ready{waitingCount > 0 ? ` · ${waitingCount} need an email` : ""}
          </p>
        ) : null}
        <Button type="button" variant="outline" onClick={rows ? () => setRows(null) : onCancel} disabled={busy !== null}>
          {rows ? "Back" : "Cancel"}
        </Button>
        {rows ? (
          <Button type="button" onClick={addReady} disabled={busy !== null || readyCount === 0}>
            {busy === "adding" ? "Adding…" : `Add ${readyCount} ${readyCount === 1 ? "person" : "people"}`}
          </Button>
        ) : (
          <Button type="button" onClick={check} disabled={busy !== null || !text.trim()}>
            {busy === "checking" ? "Checking…" : "Check list"}
          </Button>
        )}
      </DialogFooter>
    </div>
  );
}
