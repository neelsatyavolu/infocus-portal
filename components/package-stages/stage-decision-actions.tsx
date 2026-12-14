"use client";

import { useState, type ReactNode } from "react";
import { Send } from "lucide-react";
import { toast } from "sonner";
import { Spinner } from "@/components/kit/spinner";
import { ControversialToggle } from "@/components/package-stages/controversial-toggle";
import { ApproveFeedbackDialog } from "@/components/package-cycle/approve-feedback-dialog";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { StageView } from "@/components/package-stages/types";
import { approvalStageToReviewStage } from "@/src/lib/group-tile-status";
import { APPROVE_ANYWAY_CONFIRM } from "@/src/lib/package-approval";
import { useClassPolicy } from "@/components/class-policy-provider";
import { controversialHint } from "@/components/package-stages/controversial-toggle";
import type { CycleStageSlug } from "@/src/lib/package-cycle-gates";

async function postJson(url: string, body: unknown, method = "POST") {
  return fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
}

const SUBMIT_REVIEW_LABEL = "Submit review (needs revisions)";

/** One control in the decision bar. `dock`: pinned above the phone tab bar (the main decisions only). */
export type DecisionAction = { key: string; node: ReactNode; dock?: boolean };

/**
 * A producer's decisions on one stage, as matched h-9 buttons (one primary at most) plus the
 * dialogs they open. Unapprove and Remove from queue are reversible state changes, so they stay
 * outline buttons (as on the Review page), never destructive. Open review lives beside the
 * newest cut in the media panel, not here.
 * - A-roll/B-roll: Approve A-roll/B-roll → "Any feedback to add?".
 * - Initial Cut: Submit review (needs revisions) · Approve (or Approve anyway), Unapprove, and
 *   Approve anyway → "Send to Stage 2" confirm (never shown together with the Approve decision).
 *   Shown only on the tab for the package's current review stage.
 *   On the Stage 3 tab, executive producers and the super admin also get a Controversial switch
 *   (three executive approvals instead of two) until the cut is approved.
 * - Final Cut: Send to queue / Remove from queue once a Final Cut exists, and Don't queue (or
 *   Undo Don't queue) while it is off the queue.
 * - Any stage, executives / adviser / super admin: Reject (confirm first; every member's Final Cut
 *   becomes 0). A rejected package shows only Un-reject.
 * On phones only the main decision pair docks (Submit review + Approve, or the one approve).
 */
export function useStageDecisions({
  slug,
  view,
  reviewStage,
  enabled,
  queuePrimary,
  approveOutline = false,
  reload
}: {
  slug: CycleStageSlug;
  view: StageView | null;
  reviewStage?: 1 | 2 | 3;
  /** Producer view only (Groups). */
  enabled: boolean;
  /** Final Cut: Send to queue is the view's one primary. */
  queuePrimary: boolean;
  /** Initial Cut on Groups: Open review is the view's one primary, so Approve is an outline. */
  approveOutline?: boolean;
  reload: () => Promise<void>;
}) {
  const controversialSignoffs = useClassPolicy().grading.packages.controversialSignoffs;
  const [approveKind, setApproveKind] = useState<"aroll" | "cut" | null>(null);
  const [approving, setApproving] = useState(false);
  const [approveAnywayOpen, setApproveAnywayOpen] = useState(false);
  const [queueing, setQueueing] = useState(false);
  const [settingControversial, setSettingControversial] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const row = view?.row;
  const rejected = Boolean(row?.rejectedAt);

  /** Reject the package (or undo that). Throws on failure so the confirm dialog stays open. */
  async function setRejected(next: boolean) {
    if (!row) return;
    setRejecting(true);
    try {
      const response = await postJson("/api/package-cycle/reject", { rowId: row.id, rejected: next });
      const payload = (await response.json()) as { error?: { message?: string } };
      if (!response.ok) {
        const message = payload.error?.message ?? "Could not update the package.";
        toast.error(message);
        throw new Error(message);
      }
      toast.success(
        next
          ? "Package rejected. Each member's Final Cut is now 0."
          : "Rejection undone. Final Cut grades stay at 0 until you grade it again."
      );
      await reload();
    } finally {
      setRejecting(false);
    }
  }

  async function approveAroll(feedback: string) {
    if (!row) return;
    setApproving(true);
    try {
      const response = await postJson(
        "/api/package-cycle/stage",
        { kind: "approve-aroll", rowId: row.id, approved: true, feedback },
        "PATCH"
      );
      if (!response.ok) {
        toast.error("Could not update A-roll/B-roll.");
        return;
      }
      setApproveKind(null);
      toast.success("A-roll/B-roll approved.");
      await reload();
    } finally {
      setApproving(false);
    }
  }

  async function approveCut(approved: boolean, feedback?: string, unapprove = false) {
    if (!row) return;
    setApproving(true);
    try {
      const response = await postJson(`/api/package-progress/${row.id}/approval`, {
        action: unapprove ? "UNAPPROVE" : approved ? "DECIDE" : "SUBMIT_REVIEW",
        approved,
        note: approved ? feedback : undefined
      });
      if (!response.ok) {
        toast.error("Could not update the review.");
        return;
      }
      setApproveKind(null);
      toast.success(
        unapprove ? "Approval withdrawn." : approved ? "Approval recorded." : "Review submitted. Revisions requested."
      );
      await reload();
    } finally {
      setApproving(false);
    }
  }

  async function approveCutAnyway() {
    if (!row) return;
    setApproving(true);
    try {
      const response = await postJson(`/api/package-progress/${row.id}/approval`, { action: "APPROVE_ANYWAY" });
      if (!response.ok) {
        toast.error("Could not send the package to Stage 2.");
        return;
      }
      toast.success("Sent to Stage 2.");
      await reload();
    } finally {
      setApproving(false);
    }
  }

  async function setControversial(controversial: boolean) {
    if (!row) return;
    setSettingControversial(true);
    try {
      const response = await postJson(`/api/package-progress/${row.id}/approval`, {
        action: "SET_CONTROVERSIAL",
        controversial
      });
      if (!response.ok) {
        toast.error("Could not update the controversial flag.");
        return;
      }
      toast.success(controversial ? `Flagged controversial. ${controversialHint(controversialSignoffs)}.` : "No longer controversial.");
      await reload();
    } finally {
      setSettingControversial(false);
    }
  }

  async function queue(queued: boolean) {
    if (!row) return;
    setQueueing(true);
    try {
      const response = await postJson("/api/package-cycle/queue", { rowId: row.id, queued });
      const payload = (await response.json()) as { error?: { message?: string } };
      if (!response.ok) {
        toast.error(payload.error?.message ?? "Could not update the publishing queue.");
        return;
      }
      toast.success(queued ? "Sent to publishing queue." : "Removed from queue.");
      // Quiet reload keeps any scores an executive producer has typed but not saved.
      await reload();
    } finally {
      setQueueing(false);
    }
  }

  /** "Don't queue": keep this Final Cut off the publishing queue on purpose (or undo that). */
  async function markNotForAir(notForAir: boolean) {
    if (!row) return;
    setQueueing(true);
    try {
      const response = await postJson("/api/package-cycle/queue", { rowId: row.id, notForAir });
      const payload = (await response.json()) as { error?: { message?: string } };
      if (!response.ok) {
        toast.error(payload.error?.message ?? "Could not update the publishing queue.");
        return;
      }
      toast.success(notForAir ? "Marked Don't queue. It stays off the publishing queue." : "Don't queue cleared.");
      await reload();
    } finally {
      setQueueing(false);
    }
  }

  const actions: DecisionAction[] = [];
  const media = view?.media ?? [];
  // A rejected package takes no decisions; its only control is Un-reject.
  const deciding = enabled && !rejected;

  if (deciding && row && slug === "a-roll" && view?.canApproveAroll) {
    actions.push({
      key: "approve-aroll",
      dock: true,
      node: (
        <Button type="button" disabled={approving} onClick={() => setApproveKind("aroll")}>
          Approve A-roll/B-roll
        </Button>
      )
    });
  }

  if (deciding && row && slug === "initial-cut") {
    const approval = view?.cutApproval;
    const onCurrentTab = !reviewStage || reviewStage === approvalStageToReviewStage(approval?.stage);
    const canDecide = Boolean(approval?.canAct && onCurrentTab);
    if (canDecide) {
      actions.push({
        key: "submit-review",
        // With Open review in the dock (Groups), phones dock Open review + Approve only and this
        // stays in the bar; otherwise it docks beside Approve.
        dock: !approveOutline,
        node: (
          // Short words on screen; the full label stays the accessible name and the tooltip.
          <Button
            type="button"
            variant="outline"
            disabled={approving}
            onClick={() => void approveCut(false)}
            aria-label={SUBMIT_REVIEW_LABEL}
            title={SUBMIT_REVIEW_LABEL}
            className="max-lg:px-3"
          >
            Needs revisions
          </Button>
        )
      });
    }
    if (approval?.canSetControversial && (reviewStage ?? approvalStageToReviewStage(approval.stage)) === 3) {
      actions.push({
        key: "controversial",
        node: (
          <ControversialToggle
            checked={Boolean(approval.controversial)}
            disabled={settingControversial || approving}
            onChange={(next) => void setControversial(next)}
          />
        )
      });
    }
    if (approval?.canUnapprove) {
      actions.push({
        key: "unapprove",
        node: (
          <Button
            type="button"
            variant="outline"
            disabled={approving}
            onClick={() => void approveCut(false, undefined, true)}
          >
            Unapprove
          </Button>
        )
      });
    }
    if (approval?.canApproveAnyway) {
      actions.push({
        key: "approve-anyway-stage-2",
        dock: !canDecide,
        node: (
          <Button
            type="button"
            variant={canDecide || approveOutline ? "outline" : "default"}
            disabled={approving}
            onClick={() => setApproveAnywayOpen(true)}
          >
            Approve anyway
          </Button>
        )
      });
    }
    if (canDecide) {
      actions.push({
        key: "approve",
        dock: true,
        node: (
          <Button
            type="button"
            variant={approveOutline ? "outline" : "default"}
            disabled={approving}
            onClick={() => setApproveKind("cut")}
            className="max-lg:px-3"
          >
            {row.initialCutNeedsRevisions ? "Approve anyway" : "Approve"}
          </Button>
        )
      });
    }
  }

  if (deciding && row && slug === "final-cut" && media.length > 0) {
    const queued = Boolean(row.queuedForAirAt);
    actions.push({
      key: "queue",
      node: (
        <Button
          type="button"
          variant={!queued && !row.notForAirAt && queuePrimary ? "default" : "outline"}
          disabled={queueing}
          onClick={() => void queue(!queued)}
        >
          {queueing ? <Spinner /> : queued ? null : <Send aria-hidden />}
          {queued ? "Remove from queue" : "Send to queue"}
        </Button>
      )
    });
    if (!queued) {
      const notForAir = Boolean(row.notForAirAt);
      actions.push({
        key: "not-for-air",
        node: (
          <Button type="button" variant="outline" disabled={queueing} onClick={() => void markNotForAir(!notForAir)}>
            {notForAir ? "Undo Don't queue" : "Don't queue"}
          </Button>
        )
      });
    }
  }

  if (enabled && row && view?.canReject) {
    actions.push({
      key: "reject",
      node: rejected ? (
        <Button type="button" variant="outline" disabled={rejecting} onClick={() => void setRejected(false).catch(() => {})}>
          {rejecting ? <Spinner /> : null}
          Un-reject
        </Button>
      ) : (
        <Button type="button" variant="destructive-quiet" disabled={rejecting} onClick={() => setRejectOpen(true)}>
          Reject
        </Button>
      )
    });
  }

  const dialogs = (
    <>
      <ConfirmDialog
        open={rejectOpen}
        onOpenChange={setRejectOpen}
        title="Reject this package?"
        description="It leaves every pending list and the publishing queue, the group can't upload anything more, and every member's Final Cut becomes 0/50. You can undo this, but the 0s stay until you grade the Final Cut again."
        confirmLabel="Reject package"
        busyLabel="Rejecting…"
        cancelLabel="Cancel"
        onConfirm={() => setRejected(true)}
      />
      <ApproveFeedbackDialog
        open={Boolean(approveKind)}
        saving={approving}
        onOpenChange={(open) => {
          if (!open) setApproveKind(null);
        }}
        onConfirm={(feedback) => {
          if (approveKind === "aroll") {
            void approveAroll(feedback);
            return;
          }
          if (approveKind === "cut") {
            void approveCut(true, feedback);
          }
        }}
      />
      <ConfirmDialog
        open={approveAnywayOpen}
        onOpenChange={setApproveAnywayOpen}
        title="Approve anyway?"
        description={APPROVE_ANYWAY_CONFIRM}
        confirmLabel="Send to Stage 2"
        cancelLabel="Not yet"
        tone="default"
        onConfirm={() => approveCutAnyway()}
      />
    </>
  );

  return { actions, dialogs };
}
