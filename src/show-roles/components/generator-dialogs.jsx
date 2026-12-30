import { StatusTag } from "@/components/kit/status-tag";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatDate, formatReadableDate, parseDate } from "../lib/date";
import { Modal } from "./modal";

/** Pick a person for one role by hand. */
export function ManualPickDialog({ open, role, candidates, assignments, onClose, onSelect }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Pick someone for ${role}`}
      description="If they already have another role, the two people swap."
    >
      <ul className="-mx-2 max-h-[50dvh] overflow-y-auto">
        {candidates.map((candidate) => {
          const current = Object.keys(assignments).find((name) => assignments[name] === candidate);
          return (
            <li key={candidate}>
              <button
                type="button"
                onClick={() => onSelect(candidate)}
                className="flex min-h-11 w-full items-center justify-between gap-3 rounded-md px-2 text-left text-sm transition-colors hover:bg-well focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
              >
                <span className="min-w-0 break-words">{candidate}</span>
                {current ? <span className="shrink-0 text-[13px] text-muted-foreground">Now {current}</span> : null}
              </button>
            </li>
          );
        })}
      </ul>
      <DialogFooter>
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
      </DialogFooter>
    </Modal>
  );
}

function lastAnchored(date) {
  const parsed = date ? parseDate(date) : null;
  return parsed ? parsed.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "Never";
}

/** Who anchored when, and who never should. */
export function AnchorHistoryDialog({ open, rows, suggested, nonAnchorCount, saving, onToggle, onClose }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Anchor history"
      description="Longest wait first. The top two who can anchor are suggested."
    >
      <div className="max-h-[55dvh] overflow-y-auto">
        <table className="w-full text-sm">
          <thead className="sticky top-0 z-10 bg-popover text-[13px] text-muted-foreground">
            <tr className="[&>th]:pb-2 [&>th]:font-medium">
              <th className="text-left">Member</th>
              <th className="px-2 text-right">Times</th>
              <th className="px-2 text-right">Last</th>
              <th className="text-right">Non-anchor</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.name} className="border-t border-border [&>td]:h-11 [&>td]:py-1.5">
                <td className="min-w-0">
                  <span className="flex flex-wrap items-center gap-x-3">
                    <span className={row.isNonAnchor || row.isExempt ? "text-muted-foreground" : "font-medium"}>{row.name}</span>
                    {suggested.includes(row.name) ? <StatusTag tone="success">Suggested</StatusTag> : null}
                    {row.isExempt ? <StatusTag>Exempt</StatusTag> : null}
                  </span>
                </td>
                <td className="px-2 text-right tabular-nums">{row.count}</td>
                <td className="whitespace-nowrap px-2 text-right text-[13px] tabular-nums text-muted-foreground">
                  {lastAnchored(row.lastDate)}
                </td>
                <td>
                  <div className="-my-1.5 flex justify-end">
                    <Checkbox
                      size="md"
                      checked={row.isNonAnchor}
                      disabled={saving}
                      onCheckedChange={() => onToggle(row.name)}
                      aria-label={`Mark ${row.name} as non-anchor`}
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <DialogFooter className="items-center sm:justify-between">
        <p className="text-[13px] tabular-nums text-muted-foreground">{nonAnchorCount} marked as non-anchor</p>
        <Button variant="outline" className="max-sm:w-full" onClick={onClose}>
          Close
        </Button>
      </DialogFooter>
    </Modal>
  );
}

/** Add a show on a Wednesday or Friday. `problem` is the last failed try. */
export function NewShowDialog({ open, date, problem, saving, onDateChange, onCreate, onClose }) {
  const picked = date ? parseDate(date) : null;
  return (
    <Modal open={open} onClose={onClose} title="New show" description="Shows air on Wednesdays and Fridays.">
      <div className="space-y-1.5">
        <label htmlFor="new-show-date" className="text-sm font-medium">
          Show date
        </label>
        <Input
          id="new-show-date"
          type="date"
          min={formatDate(new Date())}
          value={date}
          onChange={(event) => onDateChange(event.target.value)}
        />
        <p role={problem ? "alert" : undefined} className={problem ? "text-[13px] text-danger" : "text-[13px] text-muted-foreground"}>
          {problem ?? (picked ? formatReadableDate(picked) : "Pick a date.")}
        </p>
      </div>
      <DialogFooter>
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={onCreate} disabled={saving}>
          Create show
        </Button>
      </DialogFooter>
    </Modal>
  );
}
