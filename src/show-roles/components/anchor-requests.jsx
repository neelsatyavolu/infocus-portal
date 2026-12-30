"use client";

import { useCallback, useEffect, useState } from "react";
import { Reveal } from "@/components/kit/motion";
import { RadioCards } from "@/components/kit/radio-cards";
import { StatusTag } from "@/components/kit/status-tag";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Modal } from "./modal";
import { createAnchorRequest, loadAnchorRequests, updateAnchorRequest } from "../lib/anchor-requests-api";
import { formatReadableDate, parseDate } from "../lib/date";

function showLabel(dateKey) {
  return formatReadableDate(parseDate(dateKey));
}

function LateTag() {
  return <StatusTag tone="warning">Late notice</StatusTag>;
}

function describe(request) {
  return request.kind === "SWAP" ? `Swap with ${request.swapWithName}` : "Drop slot";
}

function RequestDialog({ open, onClose, showDate, mine, classmates, onCreated }) {
  const [kind, setKind] = useState("DROP");
  const [swapWithUserId, setSwapWithUserId] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await createAnchorRequest(
        kind === "SWAP" ? { kind, showDate, swapWithUserId, reason } : { kind, showDate, reason },
      );
      onCreated();
      onClose();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Couldn't send the request.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Can't anchor this show?" description={showLabel(showDate)}>
      <form className="space-y-4" onSubmit={submit}>
        {mine?.lateNotice ? (
          <p className="text-sm text-warning">
            This show is less than 48 hours away, so the request will be marked as late notice.
          </p>
        ) : null}
        <div>
          <RadioCards
            name="anchor-request-kind"
            legend="What do you need?"
            value={kind}
            onChange={setKind}
            columns={2}
            options={[
              { value: "DROP", label: "Drop my slot", description: "The show manager finds someone else." },
              { value: "SWAP", label: "Swap with a classmate", description: "They take your slot on this show." },
            ]}
          />
          <Reveal open={kind === "SWAP"} className="space-y-1.5 pt-4">
            <p className="text-sm font-medium">Classmate</p>
            <Select value={swapWithUserId} onValueChange={setSwapWithUserId}>
              <SelectTrigger aria-label="Classmate">
                <SelectValue placeholder="Pick someone" />
              </SelectTrigger>
              <SelectContent>
                {classmates.map((person) => (
                  <SelectItem key={person.id} value={person.id}>
                    {person.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Reveal>
        </div>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">Reason (optional)</span>
          <Textarea value={reason} maxLength={500} rows={3} onChange={(event) => setReason(event.target.value)} />
        </label>
        {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy || (kind === "SWAP" && !swapWithUserId)}>
            {busy ? "Sending…" : "Send request"}
          </Button>
        </DialogFooter>
      </form>
    </Modal>
  );
}

/**
 * Anchor drop / swap requests on the generator: the selected show's anchor can ask, and producers
 * see every pending request with Approve / Deny. Renders nothing when neither applies.
 */
export function AnchorRequests({ showDate }) {
  const [state, setState] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");

  const [reloadKey, setReloadKey] = useState(0);
  const refresh = useCallback(() => setReloadKey((key) => key + 1), []);

  useEffect(() => {
    let cancelled = false;
    loadAnchorRequests(showDate)
      .then((data) => {
        if (cancelled) return;
        setState(data);
        setError("");
      })
      .catch((loadError) => {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : "Couldn't load anchor requests.");
      });
    return () => {
      cancelled = true;
    };
  }, [showDate, reloadKey]);

  async function act(id, action) {
    setBusyId(id);
    setError("");
    try {
      await updateAnchorRequest(id, action);
      refresh();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Couldn't update the request.");
    } finally {
      setBusyId("");
    }
  }

  if (!state) {
    return error ? <p role="alert" className="text-sm text-danger">{error}</p> : null;
  }

  const requests = state.requests ?? [];
  const myPending = requests.find(
    (request) => request.userId === state.viewerId && request.showDate === showDate && request.status === "PENDING",
  );
  const canAsk = Boolean(state.mine?.anchoring && state.mine?.upcoming && !myPending);
  const toDecide = state.canDecide
    ? requests.filter((request) => request.status === "PENDING" && request.userId !== state.viewerId)
    : [];

  if (!canAsk && !myPending && toDecide.length === 0 && !error) {
    return null;
  }

  return (
    <section className="space-y-3 rounded-xl bg-card px-4 py-4 sm:px-5" aria-label="Anchor requests">
      {canAsk ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">You&apos;re anchoring this show.</p>
          <Button type="button" variant="outline" size="sm" onClick={() => setDialogOpen(true)}>
            Can&apos;t make it?
          </Button>
        </div>
      ) : null}
      {myPending ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex flex-wrap items-center gap-2 text-sm text-foreground">
            Your request ({describe(myPending).toLowerCase()}) is waiting for a producer.
            {myPending.lateNotice ? <LateTag /> : null}
          </p>
          <Button
            type="button"
            variant="destructive-quiet"
            size="sm"
            disabled={busyId === myPending.id}
            onClick={() => act(myPending.id, "cancel")}
          >
            Withdraw
          </Button>
        </div>
      ) : null}
      {toDecide.length > 0 ? (
        <div className="space-y-1">
          <h2 className="text-[15px] font-medium">Anchor requests</h2>
          <ul className="divide-y divide-border">
            {toDecide.map((request) => (
              <li key={request.id} className="flex flex-col justify-between gap-3 py-3 last:pb-0 sm:flex-row sm:items-center">
                <div className="min-w-0 text-sm">
                  <div className="flex flex-wrap items-center gap-2 text-foreground">
                    <span>
                      {request.requesterName} · {describe(request)} · {showLabel(request.showDate)}
                    </span>
                    {request.lateNotice ? <LateTag /> : null}
                  </div>
                  {request.reason ? <p className="text-[13px] text-muted-foreground">{request.reason}</p> : null}
                </div>
                <div className="flex shrink-0 gap-2 max-sm:*:flex-1">
                  <Button
                    type="button"
                    variant="destructive-quiet"
                    size="sm"
                    disabled={busyId === request.id}
                    onClick={() => act(request.id, "deny")}
                  >
                    Deny
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={busyId === request.id}
                    onClick={() => act(request.id, "approve")}
                  >
                    Approve
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
      <RequestDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        showDate={showDate}
        mine={state.mine}
        classmates={state.classmates ?? []}
        onCreated={refresh}
      />
    </section>
  );
}
