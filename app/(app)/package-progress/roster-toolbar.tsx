"use client";

import type { ReactNode } from "react";
import { Eye, Pencil, RefreshCcw } from "lucide-react";
import { ActionBar } from "@/components/kit/action-bar";
import { FilterChips } from "@/components/kit/filter-chips";
import { cycleLabel } from "@/components/kit/format";
import { SECTION_RAIL, tabItemClass } from "@/components/kit/tab-styles";
import { IconButton } from "@/components/kit/icon-button";
import { CyclePicker } from "@/components/kit/pickers";
import { SegmentedControl } from "@/components/kit/segmented-control";
import { Skeleton } from "@/components/kit/skeleton";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ROSTER_FILTER_LABELS, ROSTER_FILTERS, type AssignedUser, type CycleTab, type RosterFilter } from "./roster-model";
import { cycleNumberInSemester } from "@/src/lib/package-grades";
import { useGlide } from "@/components/kit/motion";

export type RosterMode = "view" | "edit";

/** On large screens make every cycle directly reachable while editing a long roster. */
export function RosterCycles({
  cycles, selected, current, onChange
}: {
  cycles: CycleTab[];
  selected: number;
  current: number | null;
  onChange: (cycle: number) => void;
}) {
  const rail = useGlide<HTMLDivElement>();
  return (
    <div ref={rail} role="group" aria-label="Roster cycle" className={`${SECTION_RAIL} max-xl:hidden`}>
      {cycles.map(({ cycleNumber, focus }) => {
        const active = cycleNumber === selected;
        return (
          <button
            key={cycleNumber}
            type="button"
            data-on={active ? "" : undefined}
            className={tabItemClass(active, "rail")}
            aria-pressed={active}
            onClick={() => onChange(cycleNumber)}
          >
            <span className="min-w-0">
              {cycleLabel(cycleNumber)}{cycleNumber === current ? " (now)" : ""}
              {focus?.trim() && <span className="mt-0.5 block break-words text-xs font-normal">{focus}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * The one row under the header (the same shape as the Groups toolbar): filter chips and the
 * roster counts at the start; View | Edit (editors), the cycle and Refresh at the end. One control
 * height: 44px on phones, 36px from md. On phones the controls come first and the chips scroll
 * sideways under them, edge to edge.
 */
export function RosterToolbar({
  filters,
  cycles,
  activeCycleNumber,
  currentCycleNumber,
  canEdit,
  mode,
  modeDisabled,
  refreshDisabled,
  refreshing,
  onCycleChange,
  onModeChange,
  onRefresh
}: {
  /** Filter chips and counts; null while there is nothing to filter. */
  filters: ReactNode;
  cycles: CycleTab[];
  activeCycleNumber: number;
  currentCycleNumber: number | null;
  canEdit: boolean;
  mode: RosterMode;
  /** A cycle is loading or failed to load: there is nothing to edit. */
  modeDisabled: boolean;
  refreshDisabled: boolean;
  refreshing: boolean;
  onCycleChange: (cycleNumber: number) => void;
  onModeChange: (mode: RosterMode) => void;
  onRefresh: () => void;
}) {
  return (
    <div role="group" aria-label="Roster controls" className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
      {filters ? (
        <div className="order-2 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 max-sm:w-full sm:order-1">
          {filters}
        </div>
      ) : null}
      <ActionBar
        size="touch"
        align="end"
        aria-label="Mode, cycle and refresh"
        className="order-1 max-sm:w-full sm:order-2 sm:ml-auto"
      >
        {canEdit ? (
          <SegmentedControl<RosterMode>
            ariaLabel="Roster mode"
            size="touch"
            value={mode}
            onChange={onModeChange}
            options={[
              { value: "view", icon: Eye, label: <span className="max-sm:sr-only">View</span>, disabled: modeDisabled },
              { value: "edit", icon: Pencil, label: <span className="max-sm:sr-only">Edit</span>, disabled: modeDisabled }
            ]}
          />
        ) : null}
        {cycles.length > 1 ? (
          // The wrapper carries the hint for the [ and ] keys (the picker takes the row height from it).
          <span title="Switch cycles: [ and ]" className={canEdit ? "inline-flex min-w-0 max-sm:flex-1 xl:hidden" : "inline-flex min-w-0 max-sm:flex-1 xl:hidden"}>
            <CyclePicker
              cycles={cycles}
              value={activeCycleNumber}
              currentCycle={currentCycleNumber}
              onChange={onCycleChange}
              className="h-full max-sm:min-w-0"
            />
          </span>
        ) : null}
        <IconButton
          label="Refresh"
          icon={RefreshCcw}
          variant="outline"
          size="touch"
          busy={refreshing}
          disabled={refreshDisabled}
          onClick={onRefresh}
        />
      </ActionBar>
    </div>
  );
}

/**
 * The filter chips (each with its count; gap filters hide at 0) and, after them on wider screens,
 * how many groups have members and a producer (phones keep just the chips). Placeholder chips
 * while a cycle loads.
 */
export function RosterFilters({
  loading,
  value,
  counts,
  withMembers,
  withProducer,
  withoutGroup,
  showMine,
  onChange
}: {
  loading: boolean;
  value: RosterFilter;
  counts: Record<RosterFilter, number>;
  withMembers: number;
  withProducer: number;
  /** Reporters (not producers) who aren't a member of any group this cycle. */
  withoutGroup: AssignedUser[];
  /** "Assigned to me" needs to know who is signed in. */
  showMine: boolean;
  onChange: (filter: RosterFilter) => void;
}) {
  if (loading) {
    return (
      <div aria-hidden className="flex gap-2">
        <Skeleton className="h-control w-20 rounded-md" />
        <Skeleton className="h-control w-28 rounded-md" />
        <Skeleton className="h-control w-28 rounded-md" />
      </div>
    );
  }
  const onlyAll = ROSTER_FILTERS.every((id) => id === "all" || counts[id] === 0 || (id === "mine" && !showMine));
  return (
    <>
      <FilterChips<RosterFilter>
        ariaLabel="Show groups"
        size="touch"
        value={value}
        onChange={onChange}
        options={ROSTER_FILTERS.map((id) => ({
          value: id,
          label: ROSTER_FILTER_LABELS[id],
          count: counts[id],
          hideWhenZero: id !== "all",
          hidden: id === "mine" && !showMine,
          tone: id === "all" || id === "mine" ? undefined : "warning"
        }))}
        // Phones: one row that scrolls sideways edge to edge (the shell gutter is 16px), unless
        // "All" is the only chip: then the next button shares its row.
        className={onlyAll ? undefined : "-mx-4 w-[calc(100%+2rem)] max-w-none px-4 sm:mx-0 sm:w-auto sm:max-w-full sm:px-0"}
      />
      <p className="text-sm text-muted-foreground max-sm:hidden">
        <span className="text-foreground">{withMembers}</span> with members
        <span aria-hidden> · </span>
        <span className="sr-only">, </span>
        <span className="text-foreground">{withProducer}</span> with a producer
      </p>
      {withoutGroup.length > 0 ? <WithoutGroupList people={withoutGroup} /> : null}
    </>
  );
}

/** "3 not in a group": opens the names of reporters no group lists as a member this cycle. */
function WithoutGroupList({ people }: { people: AssignedUser[] }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="h-control">
          {/* One flex item, so the button's gap doesn't widen the space after the number. */}
          <span>
            {people.length} not in a group
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-0">
        <p className="px-3 pb-1 pt-3 text-[13px] text-muted-foreground">
          Reporters who aren&apos;t in any group this cycle
        </p>
        <ul aria-label="Not in a group" className="pb-2">
          {people.map((person) => (
            <li key={person.userId} className="truncate px-3 py-1.5">
              {person.name?.trim() || person.email?.split("@")[0] || "Unnamed"}
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

/** Refresh after a failed save asks first: the saved roster it loads replaces those edits. */
export function RefreshConfirm({
  open,
  onOpenChange,
  onConfirm
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) {
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      tone="default"
      title="Refresh the roster?"
      description="Some changes haven't saved. Refresh loads the saved roster and drops them."
      confirmLabel="Refresh anyway"
      cancelLabel="Stay"
      onConfirm={onConfirm}
    />
  );
}

/** Switching cycles while an edit is still saving (or failed to save) asks first. */
export function CycleSwitchConfirm({
  cycleNumber,
  open,
  saveFailed,
  onOpenChange,
  onConfirm
}: {
  cycleNumber: number | null;
  open: boolean;
  saveFailed: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) {
  const target = cycleNumber ?? "";
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      tone="default"
      title="Switch cycles?"
      description={
        saveFailed
          ? `Some changes haven't saved. Switch to Cycle ${target === "" ? "" : cycleNumberInSemester(target)} and drop them?`
          : `Changes are still saving. Switch to Cycle ${target === "" ? "" : cycleNumberInSemester(target)} anyway?`
      }
      confirmLabel="Switch anyway"
      cancelLabel="Stay"
      onConfirm={onConfirm}
    />
  );
}
