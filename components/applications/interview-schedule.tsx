"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarCheck } from "lucide-react";
import { toast } from "sonner";
import { errorMessage, send } from "@/components/applications/api";
import { Panel } from "@/components/kit/panel";
import { StatusTag } from "@/components/kit/status-tag";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { slotDay } from "@/src/lib/applications/interviews";
import type { RoundOverview } from "@/src/server/applications/review";

/**
 * Who interviews when. After the deadline, Auto-assign fills the slots in submission order; execs
 * can then move anyone. Each applicant sees their own slot on their application page.
 */
export function InterviewSchedule({ overview }: { overview: RoundOverview }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const { interviewSlots: slots, viewer, round } = overview;
  const submitted = overview.applications.filter((row) => row.status === "SUBMITTED");
  const holder = new Map(submitted.filter((row) => row.interviewSlot).map((row) => [row.interviewSlot as string, row]));
  const unplaced = submitted.filter((row) => !row.interviewSlot || !slots.some((slot) => slot.id === row.interviewSlot));
  const closed = round.closed;
  const days = [...new Set(slots.map((slot) => slot.date))];

  async function run(task: () => Promise<unknown>) {
    setBusy(true);
    try {
      await task();
      router.refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  function place(slotId: string, applicationId: string) {
    const current = holder.get(slotId);
    void run(async () => {
      if (current) await send(`/api/applications/entries/${current.id}/interview-slot`, "PUT", { slotId: null });
      if (applicationId) await send(`/api/applications/entries/${applicationId}/interview-slot`, "PUT", { slotId });
    });
  }

  function autoAssign() {
    void run(async () => {
      const result = await send<{ assigned: number; unplaced: number }>(`/api/applications/rounds/${round.id}/interviews`, "POST");
      toast.success(
        result.unplaced
          ? `Placed ${result.assigned}. ${result.unplaced} didn't fit; add more slots in Settings.`
          : result.assigned
            ? `Placed ${result.assigned} ${result.assigned === 1 ? "applicant" : "applicants"}.`
            : "Everyone already has a slot."
      );
    });
  }

  return (
    <Panel
      title="Interview schedule"
      count={slots.length}
      status={unplaced.length ? <StatusTag tone="warning">{unplaced.length} without a slot</StatusTag> : submitted.length ? <StatusTag tone="success">Everyone scheduled</StatusTag> : null}
      description={
        closed
          ? "Auto-assign gives everyone without a slot the earliest open one, in the order they submitted. Change anyone below; each applicant sees their slot on their application."
          : "Once the deadline passes, Auto-assign gives every submitted applicant a slot in the order they submitted. Slot dates and times are in Settings."
      }
      actions={
        viewer.canManage ? (
          <Button size="sm" variant="outline" disabled={busy || !closed || !unplaced.length} onClick={autoAssign}>
            <CalendarCheck aria-hidden />
            Auto-assign
          </Button>
        ) : null
      }
    >
      {slots.length === 0 ? (
        <p className="text-sm text-muted-foreground">No interview slots yet. Add them in Settings.</p>
      ) : (
        <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2 xl:grid-cols-3">
          {days.map((day) => (
            <section key={day} className="min-w-0 space-y-2">
              <h3 className="text-sm font-semibold">{slotDay(day)}</h3>
              <ul className="space-y-1.5">
                {slots
                  .filter((slot) => slot.date === day)
                  .map((slot) => {
                    const person = holder.get(slot.id);
                    return (
                      <li key={slot.id} className="flex items-center gap-2 text-sm">
                        <span className="w-14 shrink-0 font-mono text-[13px] tabular-nums text-muted-foreground">Slot {slot.number}</span>
                        {viewer.canManage ? (
                          <NativeSelect
                            size="sm"
                            aria-label={`Slot ${slot.number}, ${slotDay(slot.date)}`}
                            value={person?.id ?? ""}
                            disabled={busy}
                            onChange={(event) => place(slot.id, event.target.value)}
                            wrapperClassName="flex-1"
                          >
                            <option value="">Open</option>
                            {submitted.map((row) => (
                              <option key={row.id} value={row.id}>
                                {row.name}
                                {row.isMock ? " (mock)" : ""}
                              </option>
                            ))}
                          </NativeSelect>
                        ) : person ? (
                          <Link href={`/applications/manage/${round.id}/a/${person.id}` as never} className="truncate hover:underline">
                            {person.name}
                          </Link>
                        ) : (
                          <span className="text-muted-foreground">Open</span>
                        )}
                        {slot.time ? <span className="shrink-0 font-mono text-[12px] tabular-nums text-muted-foreground">{slot.time}</span> : null}
                      </li>
                    );
                  })}
              </ul>
            </section>
          ))}
        </div>
      )}
      {unplaced.length && slots.length ? (
        <p className="mt-4 border-t border-border pt-3 text-[13px] text-muted-foreground">
          Without a slot: {unplaced.map((row) => row.name).join(", ")}
        </p>
      ) : null}
    </Panel>
  );
}
