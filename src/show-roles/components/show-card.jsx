import { CalendarPlus, Download, FileUp, History, RefreshCcw, Trash2 } from "lucide-react";

import { ActionMenu } from "@/components/kit/menu";
import { SegmentedControl } from "@/components/kit/segmented-control";
import { StatusTag } from "@/components/kit/status-tag";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatReadableDate, parseDate } from "../lib/date";

/** The latest shows get a segment each; older ones are in the list beside them. */
const RECENT_SHOWS = 4;

function shortDate(date) {
  return parseDate(date)?.toLocaleDateString("en-US", { month: "short", day: "numeric" }) ?? date;
}

function longDate(date) {
  const parsed = date ? parseDate(date) : null;
  return parsed ? formatReadableDate(parsed) : "No show picked";
}

function listDate(date) {
  return (
    parseDate(date)?.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" }) ?? date
  );
}

function PickSelect({ label, value, options, onChange, disabled, placeholder, className }) {
  return (
    <Select value={value} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger aria-label={label} className={className}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** The open show: its date and state, the switcher to other shows, and its two anchors. */
export function ShowCard({
  date,
  currentDate,
  shows,
  status,
  filled,
  roleCount,
  anchors,
  anchorOptions,
  saving,
  loading,
  onView,
  onAnchorChange,
  onNewShow,
  onAnchorHistory,
  onRefresh,
  onImport,
  onBackup,
  onClear,
}) {
  const busy = saving || loading;
  return (
    <section aria-label="Show" className="space-y-5 rounded-xl bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="min-w-0 space-y-1">
          <h2 className="text-lg font-semibold leading-snug">{longDate(date)}</h2>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
            {status ? <StatusTag tone={status.kind === "live" ? "live" : "neutral"}>{status.label}</StatusTag> : null}
            <span className="tabular-nums">Show {shows.filter((show) => show.date <= date).length}</span>
            <span className="tabular-nums">
              {filled} of {roleCount} roles filled
            </span>
            {busy ? (
              <span role="status">
                <StatusTag spinner>{saving ? "Saving changes" : "Refreshing data"}</StatusTag>
              </span>
            ) : null}
          </div>
        </div>
        <div className="flex items-center gap-2 max-sm:w-full">
          <Button type="button" variant="outline" className="max-sm:flex-1" onClick={onNewShow} disabled={busy}>
            <CalendarPlus />
            New show
          </Button>
          <ActionMenu
            label="More generator actions"
            items={[
              { label: "Refresh", icon: RefreshCcw, onSelect: onRefresh, disabled: busy },
              { label: "Import JSON", icon: FileUp, onSelect: onImport, disabled: busy },
              { label: "Download backup", icon: Download, onSelect: onBackup, disabled: loading },
              "separator",
              { label: "Clear history", icon: Trash2, tone: "danger", onSelect: onClear, disabled: busy },
            ]}
          />
        </div>
      </div>

      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div className="min-w-0 flex-1">
          <SegmentedControl
            ariaLabel="Recent shows"
            fullWidth
            value={date}
            onChange={onView}
            options={shows
              .slice(0, RECENT_SHOWS)
              .reverse()
              .map((show) => ({ value: show.date, label: shortDate(show.date) }))}
          />
        </div>
        <PickSelect
          label="View show, including past shows"
          value={date}
          options={shows.map((show) => ({
            value: show.date,
            label: show.date === currentDate ? `${listDate(show.date)} (current)` : listDate(show.date),
          }))}
          onChange={onView}
          disabled={busy}
          placeholder="View past shows"
          className="md:w-72"
        />
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-[15px] font-medium">Anchors</h3>
          <Button type="button" variant="ghost" size="sm" className="-mr-3" onClick={onAnchorHistory} disabled={loading}>
            <History />
            Anchor history
          </Button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {anchors.map((name, slot) => (
            <div key={slot} className="space-y-1.5">
              <p className="text-[13px] text-muted-foreground">Anchor {slot + 1}</p>
              <PickSelect
                label={`Anchor ${slot + 1}`}
                value={name || "none"}
                options={anchorOptions}
                onChange={(next) => onAnchorChange(slot, next === "none" ? "" : next)}
                disabled={saving}
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
