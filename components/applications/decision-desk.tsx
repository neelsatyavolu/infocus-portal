"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { errorMessage, send } from "@/components/applications/api";
import { InterviewSchedule } from "@/components/applications/interview-schedule";
import { MyPicks, shortLabel } from "@/components/applications/my-picks";
import { Alert } from "@/components/kit/alert";
import { Panel } from "@/components/kit/panel";
import { StatusTag } from "@/components/kit/status-tag";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ordinal } from "@/src/lib/applications/desk";
import { formatPacific, pacificInputToIso } from "@/src/lib/applications/format";
import { cn } from "@/src/lib/utils";
import type { RoundOverview } from "@/src/server/applications/review";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

/** Ranking, the shared board, majority votes and release, for one round. */
export function DecisionDesk({ overview }: { overview: RoundOverview }) {
  const submitted = overview.applications.filter((row) => row.status === "SUBMITTED");
  const { viewer, myPicks } = overview;

  return (
    <div className="space-y-4">
      {overview.round.kind === "manager" ? null : <InterviewSchedule overview={overview} />}
      {viewer.canManage ? (
        <MyPicks
          key={myPicks?.submittedAt ?? "draft"}
          roundId={overview.round.id}
          lists={overview.pickLists}
          applicants={submitted.map((row) => ({ id: row.id, name: row.name, isMock: row.isMock, ai: row.ai }))}
          initialPicks={myPicks?.picks ?? {}}
          initialReasons={myPicks?.reasons ?? {}}
          submittedAt={myPicks?.submittedAt ?? null}
          fillLists={overview.round.kind !== "manager"}
        />
      ) : (
        <Alert tone="info" title="View only">
          Advisers can see everyone’s picks and votes, but only executive producers and the super admin pick and vote.
        </Alert>
      )}
      <Board overview={overview} />
      {viewer.canManage ? <ReleasePanel overview={overview} /> : null}
    </div>
  );
}

function Board({ overview }: { overview: RoundOverview }) {
  const router = useRouter();
  const [pending, setPending] = useState<string | null>(null);
  const { decisions, voters, rankers, viewer, seesOthers, pickLists } = overview;
  const pickScore = (row: (typeof overview.applications)[number]) => pickLists.map((list) => String(99 - (row.picks?.[list.key] ?? 0)).padStart(2, "0")).join("");
  const locked = Boolean(overview.round.releaseAt);
  const rows = overview.applications
    .filter((row) => row.status === "SUBMITTED")
    .sort((a, b) => pickScore(a).localeCompare(pickScore(b)) || a.name.localeCompare(b.name));

  async function vote(applicationId: string, optionKey: string | null) {
    setPending(applicationId);
    try {
      await send(`/api/applications/entries/${applicationId}/vote`, "PUT", { optionKey });
      router.refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setPending(null);
    }
  }

  return (
    <Panel
      eyebrow="Step 2 · Final vote"
      title="Vote on each applicant"
      padding="none"
      description={
        seesOthers
          ? `Everyone's picks and the AI read (reference only) for each applicant, then your vote. This vote is what decides: a decision needs ${Math.floor(Math.max(voters.length, 1) / 2) + 1} of ${voters.length} votes.`
          : `This vote is what decides: a decision needs ${Math.floor(Math.max(voters.length, 1) / 2) + 1} of ${voters.length} votes. You can vote now, but you'll see everyone's picks here only after you submit yours above.`
      }
      status={locked ? <StatusTag tone="info">Votes locked for release</StatusTag> : null}
    >
      {rows.length === 0 ? (
        <p className="px-4 py-4 text-sm text-muted-foreground md:px-6">No submitted applications yet.</p>
      ) : (
        <ul className="divide-y divide-border">
          {rows.map((row) => {
            const winner = decisions.find((decision) => decision.key === (row.decisionKey ?? row.tally.winner));
            return (
              <li key={row.id} className="space-y-3 px-4 py-4 md:px-6">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <Link href={`/applications/manage/${overview.round.id}/a/${row.id}` as never} className="text-sm font-semibold hover:underline">
                    {row.name}
                  </Link>
                  {row.isMock ? <StatusTag size="sm" tone="review">Mock</StatusTag> : null}
                  {row.choices.some(Boolean) ? <span className="text-[13px] text-muted-foreground">{row.choices.filter(Boolean).join(" / ")}</span> : null}
                  {row.picks
                    ? pickLists.map((list) => (
                        <span key={list.key} className="text-[13px]" title={`Execs who picked ${row.name} for ${list.label}`}>
                          {shortLabel(list.label)} {row.picks?.[list.key] ?? 0}
                        </span>
                      ))
                    : null}
                  {row.ai ? (
                    <span className="text-[13px] text-muted-foreground" title="AI read, reference only">
                      AI {ordinal(row.ai.place)} of {row.ai.of}
                    </span>
                  ) : null}
                  {winner ? <StatusTag tone="success">{winner.label}</StatusTag> : row.tally.cast ? <StatusTag tone="warning">Split</StatusTag> : null}
                </div>
                {seesOthers && rankers.length ? (
                  <div className="flex flex-wrap gap-2">
                    {rankers.map((ranker) => {
                      const list = pickLists.find((item) => ranker.picks[item.key]?.includes(row.id));
                      if (!list) return null;
                      const reason = ranker.reasons[row.id];
                      return (
                        <span key={ranker.reviewerId} className="inline-flex max-w-full items-baseline gap-1.5 rounded-md bg-well px-2.5 py-1 text-left text-[13px]" title={reason || undefined}>
                          <span className="text-muted-foreground">{ranker.name.split(" ")[0]}</span>
                          <span>{shortLabel(list.label)}</span>
                          {reason ? <span className="min-w-0 text-muted-foreground">· {reason}</span> : null}
                        </span>
                      );
                    })}
                  </div>
                ) : null}
                <div className="flex flex-wrap items-center gap-2">
                  {decisions.map((decision) => {
                    const count = row.tally.counts[decision.key] ?? 0;
                    const mine = row.myVote === decision.key;
                    return viewer.isVoter ? (
                      <Button
                        key={decision.key}
                        size="sm"
                        variant={mine ? "default" : "outline"}
                        aria-pressed={mine}
                        disabled={locked || pending === row.id}
                        onClick={() => void vote(row.id, mine ? null : decision.key)}
                      >
                        {decision.label}
                        <span className="opacity-80">{count}</span>
                      </Button>
                    ) : (
                      <span key={decision.key} className={cn("rounded-md bg-well px-2.5 py-1 text-[13px]", count && "text-foreground")}>
                        {decision.label} <span>{count}</span>
                      </span>
                    );
                  })}
                  <span className="text-[13px] text-muted-foreground">
                    {row.tally.cast}/{voters.length} voted
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

function ReleasePanel({ overview }: { overview: RoundOverview }) {
  const router = useRouter();
  const [when, setWhen] = useState("2027-03-24T20:00");
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState<"release" | "cancel" | null>(null);
  const { round } = overview;
  const undecided = overview.applications.filter((row) => row.status === "SUBMITTED" && !row.isMock && !row.tally.winner).length;

  async function setRelease(releaseAt: string | null, message: string) {
    setBusy(true);
    try {
      await send(`/api/applications/rounds/${round.id}/release`, "PUT", { releaseAt });
      toast.success(message);
      router.refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel
      eyebrow="Step 3 · Release"
      title="Release decisions"
      description="Releasing freezes each applicant's majority decision and locks votes. Each applicant sees only their own result, on this site."
      status={
        round.released ? (
          <StatusTag tone="success">Released</StatusTag>
        ) : round.releaseAt ? (
          <StatusTag tone="info">Scheduled {formatPacific(round.releaseAt)}</StatusTag>
        ) : undecided ? (
          <StatusTag tone="warning">{undecided} without a majority</StatusTag>
        ) : (
          <StatusTag tone="success">Ready</StatusTag>
        )
      }
    >
      <FinalList overview={overview} />
      {round.releaseAt ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm">
            {round.released ? "Applicants can see their decisions." : `Applicants see their decisions from ${formatPacific(round.releaseAt)}.`}
          </p>
          <Button
            variant="destructive-quiet"
            disabled={busy}
            onClick={() => setConfirming("cancel")}
          >
            {round.released ? "Un-release" : "Cancel release"}
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap items-end gap-3">
          <label className="grid gap-1.5 text-[13px] font-medium text-muted-foreground">
            Release at (Pacific)
            <Input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className="w-56" />
          </label>
          <Button variant="outline" disabled={busy || !when} onClick={() => void setRelease(pacificInputToIso(when), "Release scheduled.")}>
            Schedule release
          </Button>
          <Button
            disabled={busy}
            onClick={() => setConfirming("release")}
          >
            Release now
          </Button>
        </div>
      )}
      <ConfirmDialog
        open={confirming === "release"}
        onOpenChange={(open) => setConfirming(open ? "release" : null)}
        title="Release decisions now?"
        description="Applicants see their own result right away, and votes lock."
        confirmLabel="Release now"
        cancelLabel="Not yet"
        tone="default"
        onConfirm={() => setRelease(new Date().toISOString(), "Decisions released.")}
      />
      <ConfirmDialog
        open={confirming === "cancel"}
        onOpenChange={(open) => setConfirming(open ? "cancel" : null)}
        title={round.released ? "Hide decisions again?" : "Cancel the scheduled release?"}
        description={round.released ? "Applicants stop seeing their decisions, and votes unlock." : "Decisions stay hidden, and votes unlock."}
        confirmLabel={round.released ? "Un-release" : "Cancel release"}
        cancelLabel="Keep it"
        onConfirm={() => setRelease(null, "Release cancelled. Votes are unlocked.")}
      />
    </Panel>
  );
}

/** Who lands where: each decision's applicants (the frozen decision once released, else the majority), then anyone still split. */
function FinalList({ overview }: { overview: RoundOverview }) {
  const submitted = overview.applications.filter((row) => row.status === "SUBMITTED");
  const outcome = (row: (typeof submitted)[number]) => row.decisionKey ?? row.tally.winner ?? null;
  const groups = [
    ...overview.decisions.map((decision) => ({ key: decision.key, label: decision.label, rows: submitted.filter((row) => outcome(row) === decision.key) })),
    { key: "split", label: "No majority yet", rows: submitted.filter((row) => !outcome(row)) }
  ].filter((group) => group.key !== "split" || group.rows.length);

  return (
    <div className="mb-5 grid gap-x-6 gap-y-4 border-b border-border pb-5 sm:grid-cols-2 xl:grid-cols-4">
      {groups.map((group) => (
        <section key={group.key} className="min-w-0 space-y-2">
          <div className="flex items-baseline gap-2">
            <h3 className="text-sm font-semibold">{group.label}</h3>
            <span className="text-[13px] text-muted-foreground">{group.rows.length}</span>
          </div>
          {group.rows.length ? (
            <ul className="space-y-1 text-sm">
              {[...group.rows]
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((row) => (
                  <li key={row.id} className="flex items-center gap-2">
                    <Link href={`/applications/manage/${overview.round.id}/a/${row.id}` as never} className="truncate hover:underline">
                      {row.name}
                    </Link>
                    {row.isMock ? <StatusTag size="sm" tone="review">Mock</StatusTag> : null}
                  </li>
                ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Nobody yet</p>
          )}
        </section>
      ))}
    </div>
  );
}
