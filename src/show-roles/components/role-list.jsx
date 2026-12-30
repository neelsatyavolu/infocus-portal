import { CheckCheck, Plus, RotateCcw, Settings2 } from "lucide-react";

import { Avatar } from "@/components/kit/avatar";
import { ProgressBar } from "@/components/kit/progress";
import { StatusTag } from "@/components/kit/status-tag";
import { Button } from "@/components/ui/button";

/** A pick this many shows back or more counts as a first time. */
const RECENCY_LIMIT = 25;

function statusOf(assignee, confirmed) {
  if (!assignee) return { label: "Unassigned", tone: "neutral" };
  return confirmed ? { label: "Confirmed", tone: "success" } : { label: "Pending", tone: "warning" };
}

function lastRoleLabel(recency) {
  if (typeof recency !== "number" || recency <= 0 || recency >= RECENCY_LIMIT) return "First time";
  return `${recency} show${recency === 1 ? "" : "s"} ago`;
}

function RoleRow({ role, assignee, confirmed, recency, saving, onRepick, onPick, onToggleConfirm }) {
  const status = statusOf(assignee, confirmed);
  return (
    <li className="grid items-center gap-x-4 gap-y-3 py-3.5 @2xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_18rem]">
      <div className="flex min-w-0 items-center justify-between gap-3 @2xl:block @2xl:space-y-0.5">
        <h3 className="min-w-0 break-words text-[15px] font-medium leading-snug">{role}</h3>
        <StatusTag tone={status.tone}>{status.label}</StatusTag>
      </div>
      {assignee ? (
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={assignee} size={36} />
          <div className="min-w-0">
            <p className="break-words text-sm font-medium leading-snug">{assignee}</p>
            <p title="Last role before this show" className="text-[13px] tabular-nums text-muted-foreground">{lastRoleLabel(recency)}</p>
          </div>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">No one assigned yet</p>
      )}
      {assignee ? (
        <div className="grid grid-cols-3 gap-2">
          <Button type="button" variant="outline" size="sm" disabled={saving} onClick={onRepick}>
            <RotateCcw />
            Re-pick
          </Button>
          <Button type="button" variant="outline" size="sm" disabled={saving} onClick={onPick}>
            Manual
          </Button>
          <Button type="button" variant={confirmed ? "ghost" : "outline"} size="sm" disabled={saving} onClick={onToggleConfirm}>
            {confirmed ? "Unconfirm" : "Confirm"}
          </Button>
        </div>
      ) : (
        <Button type="button" variant="outline" size="sm" disabled={saving} onClick={onPick}>
          <Plus />
          Pick member
        </Button>
      )}
    </li>
  );
}

/** Every crew role and backup of the open show, one row each. */
export function RoleList({ roles, confirmedCount, roleCount, saving, loading, onConfirmAll, onEditRoles, onRepick, onPick, onToggleConfirm }) {
  return (
    <section aria-labelledby="role-assignments" className="@container rounded-xl bg-card px-4 pb-2 pt-4 sm:px-5 sm:pt-5">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 pb-2">
        <div className="space-y-1.5">
          <h2 id="role-assignments" className="text-lg font-semibold leading-snug">
            Role assignments
          </h2>
          <div className="flex items-center gap-3 text-[13px] tabular-nums text-muted-foreground">
            {confirmedCount} of {roleCount} confirmed
            <ProgressBar label="Roles confirmed" value={confirmedCount} max={roleCount || 1} className="w-28" />
          </div>
        </div>
        <div className="flex items-center gap-2 max-sm:w-full max-sm:*:flex-1">
          <Button type="button" variant="ghost" onClick={onEditRoles} disabled={loading}>
            <Settings2 />
            Edit roles
          </Button>
          <Button type="button" variant="outline" onClick={onConfirmAll} disabled={saving || loading}>
            <CheckCheck />
            Confirm all
          </Button>
        </div>
      </div>
      <ul className="divide-y divide-border">
        {roles.map((entry) => (
          <RoleRow
            key={entry.role}
            {...entry}
            saving={saving}
            onRepick={() => onRepick(entry.role)}
            onPick={() => onPick(entry.role)}
            onToggleConfirm={() => onToggleConfirm(entry.role)}
          />
        ))}
      </ul>
    </section>
  );
}
