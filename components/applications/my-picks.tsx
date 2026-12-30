"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { errorMessage, send } from "@/components/applications/api";
import { Panel } from "@/components/kit/panel";
import { SegmentedControl } from "@/components/kit/segmented-control";
import { SaveState, StatusTag, type SaveStateValue } from "@/components/kit/status-tag";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { WordCount } from "@/components/applications/word-count";
import type { PickList } from "@/src/lib/applications/config";
import { MAX_PICK_REASON_WORDS, ordinal, pickReasonProblems, picksProblems, type Picks } from "@/src/lib/applications/desk";
import { cn } from "@/src/lib/utils";
import { Appear } from "@/components/public-entry/motion";

type Applicant = { id: string; name: string; isMock: boolean; ai: { place: number; of: number } | null };

/** "Executive Producer" → "EP", for tight spots. */
export function shortLabel(label: string) {
  return label
    .split(/\s+/)
    .map((word) => word[0] ?? "")
    .join("")
    .toUpperCase();
}

/**
 * The signed-in exec's picks: N people per list (2 for Executive Producer, 3 for Associate Producer
 * by default), one list per person, a reason each. Others' picks unlock once these are submitted.
 */
export function MyPicks({
  roundId,
  lists,
  applicants,
  initialPicks,
  initialReasons,
  submittedAt,
  fillLists = true
}: {
  roundId: string;
  lists: PickList[];
  /** Every list must be full to submit (producer rounds); manager rounds may leave lists short. */
  fillLists?: boolean;
  applicants: Applicant[];
  initialPicks: Picks;
  initialReasons: Record<string, string>;
  submittedAt: string | null;
}) {
  const router = useRouter();
  const [picks, setPicks] = useState<Picks>(() => Object.fromEntries(lists.map((list) => [list.key, initialPicks[list.key] ?? []])));
  const [reasons, setReasons] = useState(initialReasons);
  const [state, setState] = useState<SaveStateValue>(submittedAt ? "saved" : "idle");
  const listOf = (id: string) => lists.find((list) => picks[list.key]?.includes(id))?.key ?? "";
  const names = Object.fromEntries(applicants.map((applicant) => [applicant.id, applicant.name]));
  const problems = [...picksProblems(picks, lists, applicants.length, fillLists), ...pickReasonProblems(picks, reasons, names)];

  function choose(id: string, key: string) {
    setPicks((current) => {
      const cleared = Object.fromEntries(Object.entries(current).map(([listKey, ids]) => [listKey, ids.filter((other) => other !== id)]));
      return key ? { ...cleared, [key]: [...(cleared[key] ?? []), id] } : cleared;
    });
    setState("dirty");
  }

  async function save(submit: boolean) {
    setState("saving");
    try {
      await send(`/api/applications/rounds/${roundId}/ranking`, "PUT", { picks, reasons, submit });
      setState("saved");
      if (submit) toast.success(submittedAt ? "Picks updated." : "Picks submitted. Everyone's picks are now visible to you.");
      router.refresh();
    } catch (error) {
      setState("error");
      toast.error(errorMessage(error));
    }
  }

  return (
    <Panel
      eyebrow="Step 1 · Private shortlist"
      title="Your picks"
      status={
        <>
          {submittedAt ? <StatusTag tone="success">Submitted</StatusTag> : <StatusTag tone="warning">Not submitted</StatusTag>}
          <SaveState state={state} />
        </>
      }
      description={`Who you think should get each role: pick ${lists.map((list) => `${list.count} for ${list.label}`).join(" and ")}, with a short reason for each (up to ${MAX_PICK_REASON_WORDS} words). Picks don't decide anything on their own; they show up on the vote below once you submit, and you see everyone else's picks then.`}
      footer={
        <>
          <span className="flex flex-wrap gap-3">
            {lists.map((list) => (
              <span key={list.key} className={cn((picks[list.key]?.length ?? 0) >= list.count && "text-foreground")}>
                {list.label} {picks[list.key]?.length ?? 0}/{list.count}
              </span>
            ))}
            {problems[0] ? <span className="text-muted-foreground">{problems[0]}</span> : null}
          </span>
          <span className="flex gap-2">
            {!submittedAt ? (
              <Button size="sm" variant="outline" onClick={() => void save(false)} disabled={state === "saving"}>
                Save draft
              </Button>
            ) : null}
            <Button size="sm" onClick={() => void save(true)} disabled={state === "saving" || problems.length > 0} title={problems[0]}>
              {submittedAt ? "Save changes" : "Submit picks"}
            </Button>
          </span>
        </>
      }
    >
      {applicants.length === 0 ? (
        <p className="text-sm text-muted-foreground">No submitted applications yet.</p>
      ) : (
        <ul className="-my-2 divide-y divide-border">
          {applicants.map((applicant) => {
            const current = listOf(applicant.id);
            return (
              <li key={applicant.id} className="grid gap-x-4 gap-y-2 py-3 lg:grid-cols-[minmax(10rem,14rem)_minmax(0,1fr)] lg:items-start xl:grid-cols-[14rem_auto_minmax(0,1fr)]">
                <div className="min-w-0">
                  <span className="flex items-center gap-2 truncate text-sm font-medium">
                    {applicant.name}
                    {applicant.isMock ? <StatusTag size="sm" tone="review">Mock</StatusTag> : null}
                  </span>
                  {applicant.ai ? <span className="text-[13px] text-muted-foreground">AI {ordinal(applicant.ai.place)} of {applicant.ai.of}</span> : null}
                </div>
                <SegmentedControl
                  size="sm"
                  ariaLabel={`Pick ${applicant.name} for`}
                  value={current}
                  onChange={(key) => choose(applicant.id, key)}
                  options={[
                    { value: "", label: "None" },
                    ...lists.map((list) => ({
                      value: list.key,
                      label: (
                        <>
                          <span className="sm:hidden">{shortLabel(list.label)}</span>
                          <span className="hidden sm:inline">{list.label}</span>
                        </>
                      ),
                      disabled: current !== list.key && (picks[list.key]?.length ?? 0) >= list.count
                    }))
                  ]}
                  className="w-fit max-w-full"
                />
                <Appear className="lg:col-start-2 xl:col-start-3">
                {current ? (
                  <div className="space-y-1">
                    <Input
                      aria-label={`Why ${applicant.name} for ${lists.find((list) => list.key === current)?.label ?? ""}`}
                      aria-describedby={`pick-reason-${applicant.id}`}
                      value={reasons[applicant.id] ?? ""}
                      maxLength={2000}
                      placeholder={`Why ${applicant.name.split(" ")[0]} for ${lists.find((list) => list.key === current)?.label ?? ""}? (required)`}
                      onChange={(event) => {
                        setReasons((all) => ({ ...all, [applicant.id]: event.target.value }));
                        setState("dirty");
                      }}
                      className="h-control-sm"
                    />
                    <WordCount id={`pick-reason-${applicant.id}`} value={reasons[applicant.id] ?? ""} max={MAX_PICK_REASON_WORDS} />
                  </div>
                ) : null}
                </Appear>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
