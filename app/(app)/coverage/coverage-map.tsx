"use client";

import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowLeft, ArrowUpRight, ChevronRight, Lightbulb, Sparkles } from "lucide-react";
import { InlineNote } from "@/components/kit/alert";
import { StatusTag } from "@/components/kit/status-tag";
import { Button } from "@/components/ui/button";
import { useClassPolicy } from "@/components/class-policy-provider";
import { COVERAGE_AREA_LABELS, coverageCalendarYear, type CoverageArea } from "@/src/lib/coverage-groups";
import { MONTH_SHORT } from "@/src/lib/coverage-timing";
import {
  formatCoverageMonth,
  formatMonthsSince,
  type CoverageColumn,
  type CoverageGroupSummary,
  type CoverageMap
} from "@/src/lib/coverage";
import { cn } from "@/src/lib/utils";

const SOURCE_LABELS = { package: "Package", website: "infocusnews.tv", youtube: "YouTube" } as const;

/** Gaps listed before "Show all". */
const GAPS_SHOWN = 8;
const PENDING_RING = "outline outline-[1.5px] -outline-offset-[1.5px] outline-[var(--brand-green)]";

/**
 * Heat steps for a month's aired stories: InFocus Green mixed into the empty-cell fill. Built on
 * --brand-fill so the seasonal themes recolor it with the rest of the Portal.
 */
function heatStyle(count: number): CSSProperties | undefined {
  if (count <= 0) return undefined;
  const strength = count === 1 ? 38 : count === 2 ? 68 : 100;
  return { backgroundColor: `color-mix(in oklab, var(--brand-fill) ${strength}%, var(--ink-3))` };
}

function cellTitle(column: CoverageColumn, aired: number, pending: number) {
  const parts = [aired ? `${aired} ${aired === 1 ? "story" : "stories"}` : "No stories", pending ? `${pending} in the works` : ""];
  return `${column.label}: ${parts.filter(Boolean).join(", ")}`;
}

function Cell({ column, aired, pending, quiet }: { column: CoverageColumn; aired: number; pending: number; quiet: boolean }) {
  return (
    <span
      title={cellTitle(column, aired, pending)}
      style={heatStyle(aired)}
      className={cn(
        "block h-6 rounded-sm",
        // Months the group isn't active (a team's off season) read as lighter, so the season shows.
        column.future
          ? cn("border border-dashed", quiet ? "border-border/50" : "border-[var(--ink-4)]")
          : aired === 0 && (quiet ? "bg-[var(--ink-2)]" : "bg-[var(--ink-3)]"),
        // In the works: an inset outline, so it reads on an empty cell and on a filled one.
        pending > 0 && PENDING_RING
      )}
    />
  );
}

function isQuiet(group: CoverageGroupSummary, column: CoverageColumn) {
  return column.month !== undefined && group.active !== null && !group.active.includes(column.month);
}

function rowLabel(group: CoverageGroupSummary, columns: number) {
  const status = group.isGap ? (group.when.urgency === 3 ? `gap, ${group.when.note?.toLowerCase()}` : "gap") : `${group.count} stories`;
  return `${group.label}: ${status}, last covered ${formatMonthsSince(group.monthsSince).toLowerCase()}${group.inProgress ? `, ${group.inProgress} in the works` : ""}. ${columns} columns. Open stories.`;
}

function GroupRow({ group, columns, onOpen }: { group: CoverageGroupSummary; columns: CoverageColumn[]; onOpen: (id: string, button: HTMLButtonElement) => void }) {
  return (
    <li className="col-span-full grid grid-cols-subgrid">
      <button
        type="button"
        onClick={(event) => onOpen(group.id, event.currentTarget)}
        aria-label={rowLabel(group, columns.length)}
        className="col-span-full grid min-h-10 grid-cols-subgrid items-center rounded-sm px-1 text-left sm:px-2 transition-colors hover:bg-[var(--ink-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--brand-green)]"
      >
        <span className="flex min-w-0 flex-col py-1.5 sm:flex-row sm:items-center sm:gap-2">
          <span className="break-words text-sm font-medium text-foreground">{group.label}</span>
          {group.isGap && group.when.urgency < 3 ? (
            <StatusTag tone="warning" size="sm" className="self-start sm:self-auto">Gap</StatusTag>
          ) : null}
          {group.isGap && group.when.urgency === 3 ? <span className="truncate text-xs text-muted-foreground">{group.when.note}</span> : null}
        </span>
        {columns.map((column, index) => (
          <Cell key={column.key} column={column} aired={group.cells[index]} pending={group.pendingCells[index]} quiet={isQuiet(group, column)} />
        ))}
        <span className="hidden text-right font-mono text-[13px] tabular-nums text-foreground sm:block">{group.count || "–"}</span>
        <span className={cn("hidden truncate text-xs md:block", group.isGap && group.when.urgency < 3 ? "text-[var(--brand-amber)]" : "text-muted-foreground")}>
          {formatMonthsSince(group.monthsSince)}
        </span>
      </button>
    </li>
  );
}

function Legend() {
  const swatch = "inline-block h-3 w-4 rounded-sm";
  return (
    <ul aria-label="Legend" className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
      <li className="flex items-center gap-1.5"><span className={cn(swatch, "bg-[var(--ink-3)]")} />None</li>
      <li className="flex items-center gap-1.5"><span className={cn(swatch, "bg-[var(--ink-2)] outline outline-1 -outline-offset-1 outline-border")} />Off season</li>
      {[1, 2, 3].map((count) => (
        <li key={count} className="flex items-center gap-1.5">
          <span className={swatch} style={heatStyle(count)} />
          {count === 3 ? "3+" : count}
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <span className={cn(swatch, "bg-[var(--ink-3)]", PENDING_RING)} />
        In the works
      </li>
    </ul>
  );
}

/** Quiet until later in the year (a team out of season): folded away so what matters now leads. */
function isLater(group: CoverageGroupSummary) {
  return group.when.urgency === 3;
}

function LaterRows({
  area,
  groups,
  open,
  onToggle,
  renderRow
}: {
  area: CoverageArea;
  groups: CoverageGroupSummary[];
  open: boolean;
  onToggle: () => void;
  renderRow: (group: CoverageGroupSummary) => ReactNode;
}) {
  if (!groups.length) return null;
  const listId = `coverage-later-${area}`;
  return (
    <div className="col-span-full grid grid-cols-subgrid">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={listId}
        className="col-span-full flex min-h-10 items-center gap-2 rounded-sm px-1 text-left text-[13px] text-muted-foreground transition-colors hover:bg-[var(--ink-2)] hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--brand-green)] sm:px-2"
      >
        <ChevronRight className={cn("h-4 w-4 shrink-0 transition-transform", open && "rotate-90")} aria-hidden />
        <span>
          Later in the year <span className="font-mono tabular-nums">{groups.length}</span>
          <span className="hidden sm:inline"> · {area === "sports" ? "teams out of season" : "quiet until later"}</span>
        </span>
      </button>
      {open ? (
        <ul id={listId} className="col-span-full grid grid-cols-subgrid gap-y-0.5">
          {groups.map(renderRow)}
        </ul>
      ) : null}
    </div>
  );
}

function GapsPanel({ gaps, gapMonths, onOpen }: { gaps: CoverageGroupSummary[]; gapMonths: number; onOpen: (id: string, button: HTMLButtonElement) => void }) {
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? gaps : gaps.slice(0, GAPS_SHOWN);
  return (
    <section aria-labelledby="coverage-gaps-title" className="rounded-md border border-border bg-card">
      <div className="border-b border-border px-4 py-3">
        <h2 id="coverage-gaps-title" className="flex items-baseline justify-between gap-3 text-base font-semibold tracking-[-0.01em] text-foreground">
          Gaps to pitch
          <span className="font-mono text-[13px] font-normal tabular-nums text-muted-foreground">{gaps.length}</span>
        </h2>
        <p className="mt-1 text-[13px] leading-snug text-muted-foreground">
          {gaps.length
            ? `No story in ${gapMonths}+ months, what's happening now first. The next Ideas set suggests a few.`
            : `Every group has a story from the last ${gapMonths} months, or one in the works.`}
        </p>
      </div>
      {gaps.length ? (
        <ol className="divide-y divide-border">
          {shown.map((gap) => (
            <li key={gap.id}>
              <button
                type="button"
                onClick={(event) => onOpen(gap.id, event.currentTarget)}
                className="flex min-h-11 w-full items-center justify-between gap-3 px-4 py-2 text-left transition-colors hover:bg-[var(--ink-3)] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--brand-green)]"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-foreground">{gap.label}</span>
                  <span className={cn("block truncate text-xs", gap.when.urgency === 0 ? "text-[var(--brand-green)]" : "text-muted-foreground")}>
                    {gap.when.note ?? COVERAGE_AREA_LABELS[gap.area]}
                  </span>
                </span>
                <span className={cn("shrink-0 text-xs", gap.monthsSince === null ? "text-[var(--brand-amber)]" : "text-[var(--ink-text)]")}>
                  {gap.lastCovered ? formatCoverageMonth(gap.lastCovered) : "Never"}
                </span>
              </button>
            </li>
          ))}
        </ol>
      ) : null}
      {gaps.length > GAPS_SHOWN ? (
        <div className="border-t border-border p-2">
          <Button variant="ghost" size="sm" className="w-full" onClick={() => setShowAll((value) => !value)}>
            {showAll ? "Show fewer" : `Show all ${gaps.length}`}
          </Button>
        </div>
      ) : null}
    </section>
  );
}

const detailLabel = "text-[11px] font-medium uppercase tracking-[0.11em] text-muted-foreground";

/** What the research says about the group: when it happens, what's in it, and where to start. */
function GroupBrief({ group }: { group: CoverageGroupSummary }) {
  // Compared by value: the map crosses from the server as JSON, so object identity is lost.
  const soon = new Set(group.upcoming.map((entry) => `${entry.month}:${entry.label}`));
  const isSoon = (entry: { month: number; label: string }) => soon.has(`${entry.month}:${entry.label}`);
  const calendarYear = coverageCalendarYear(new Date(), useClassPolicy());
  return (
    <>
      {group.moments.length ? (
        <section aria-label={`${calendarYear} calendar`}>
          <h3 className={detailLabel}>{calendarYear} calendar</h3>
          <ul className="mt-2 space-y-1.5">
            {group.moments.map((entry) => (
              <li key={`${entry.month}-${entry.label}`} className="flex items-baseline gap-3 text-sm">
                <span className={cn("w-9 shrink-0 font-mono text-xs tabular-nums", isSoon(entry) ? "text-[var(--brand-green)]" : "text-muted-foreground")}>
                  {MONTH_SHORT[entry.month]}
                </span>
                <span className={isSoon(entry) ? "text-foreground" : "text-[var(--ink-text)]"}>{entry.label}</span>
                {isSoon(entry) ? <StatusTag tone="info" size="sm">Soon</StatusTag> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {group.angles.length ? (
        <section aria-label="Story starters">
          <h3 className={detailLabel}>Story starters</h3>
          <ul className="mt-2 space-y-2">
            {group.angles.map((angle) => (
              <li key={angle} className="flex gap-2 text-sm leading-snug text-foreground">
                <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--brand-green)]" aria-hidden />
                <span>{angle}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {group.includes.length ? (
        <section aria-label="Includes">
          <h3 className={detailLabel}>Includes</h3>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {group.includes.map((name) => (
              <li key={name}><StatusTag tone="neutral" wrap>{name}</StatusTag></li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}

function focusBackButton(button: HTMLButtonElement | null) {
  if (!button) return;
  button.focus({ preventScroll: true });
  button.scrollIntoView({ block: "start" });
}

function GroupDetail({ group, map, onClose }: { group: CoverageGroupSummary; map: CoverageMap; onClose: () => void }) {
  const stories = group.storyIds.flatMap((id) => (map.stories[id] ? [map.stories[id]] : []));
  return (
    <section
      aria-labelledby="coverage-group"
      onKeyDown={(event) => { if (event.key === "Escape") onClose(); }}
      className="space-y-4"
    >
      <Button
        variant="outline"
        className="h-10 scroll-mt-28"
        onClick={onClose}
        ref={focusBackButton}
      >
        <ArrowLeft aria-hidden /> Back to map
      </Button>
      <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <section className="min-w-0 space-y-5 border border-border bg-card p-5">
          <div>
            <p className={detailLabel}>{COVERAGE_AREA_LABELS[group.area]}</p>
            <h2 id="coverage-group" className="mt-2 break-words text-2xl font-semibold">{group.label}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{group.hint}</p>
          </div>
          {group.isGap || group.inProgress > 0 || group.when.note ? (
            <div className="flex flex-wrap gap-1.5">
              {group.isGap && <StatusTag tone={group.when.urgency === 3 ? "muted" : "warning"}>Gap</StatusTag>}
              {group.inProgress > 0 && <StatusTag tone="success">{group.inProgress} in the works</StatusTag>}
              {group.when.note && <StatusTag tone={group.when.urgency === 0 ? "info" : "neutral"} wrap>{group.when.note}</StatusTag>}
            </div>
          ) : null}
          <dl className="grid grid-flow-col auto-cols-fr gap-3 border-b border-border pb-4">
            {[
              ...(map.view === "year" ? [["This year", String(group.count)]] : []),
              ["All time", String(group.total)],
              ["Last covered", group.lastCovered ? formatCoverageMonth(group.lastCovered) : "Never"]
            ].map(([label, value]) => (
              <div key={label} className="min-w-0">
                <dt className="font-medium uppercase tracking-[0.11em] text-[11px] text-muted-foreground">{label}</dt>
                <dd className="mt-1 font-mono text-sm tabular-nums text-foreground">{value}</dd>
              </div>
            ))}
          </dl>
          <GroupBrief group={group} />
        </section>
        <section className="min-w-0 space-y-3 border border-border bg-card p-5">
          <h3 className="text-lg font-semibold">Stories</h3>
          {stories.length ? (
            <ol className="divide-y divide-border">
              {stories.map((story) => {
                const body = (
                  <>
                    <span className="w-16 shrink-0 pt-px font-mono text-xs tabular-nums text-muted-foreground">{formatCoverageMonth(story.storyDate)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm leading-snug text-foreground group-hover:underline underline-offset-2">{story.title}</span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                        {SOURCE_LABELS[story.source]}
                        {story.inProgress ? <StatusTag tone="success" size="sm">In the works</StatusTag> : null}
                      </span>
                    </span>
                    {story.url ? <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--brand-green)]" aria-hidden /> : null}
                  </>
                );
                return (
                  <li key={story.id}>
                    {story.url ? (
                      <a
                        href={story.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group flex min-h-11 items-start gap-3 rounded-sm py-2.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-green)]"
                      >
                        {body}
                        <span className="sr-only"> (opens in a new tab)</span>
                      </a>
                    ) : (
                      <div className="flex min-h-11 items-start gap-3 py-2.5">{body}</div>
                    )}
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="text-sm text-[var(--ink-text)]">No stories yet. It&rsquo;s on the gap list the next Ideas set draws from.</p>
          )}
        </section>
      </div>
    </section>
  );
}

export function CoverageMapView({ map, gapMonths }: { map: CoverageMap; gapMonths: number }) {
  // Areas whose "Later in the year" rows are shown.
  const [expanded, setExpanded] = useState<ReadonlySet<CoverageArea>>(new Set());
  const toggleArea = (area: CoverageArea) =>
    setExpanded((current) => (current.has(area) ? new Set([...current].filter((entry) => entry !== area)) : new Set([...current, area])));
  const [openId, setOpenId] = useState<string | null>(null);
  const source = useRef<HTMLElement | null>(null);
  const open = map.areas.flatMap((area) => area.groups).find((group) => group.id === openId);
  function openGroup(id: string, button: HTMLButtonElement) {
    source.current = button;
    setOpenId(id);
  }
  function closeGroup() {
    setOpenId(null);
    window.requestAnimationFrame(() => {
      source.current?.focus({ preventScroll: true });
      source.current?.scrollIntoView({ block: "center" });
    });
  }
  // Label and one column per month or year; the story count from sm, last covered from md.
  const columns = map.columns.length;
  const template = {
    "--coverage-cols": `minmax(6rem, 13rem) repeat(${columns}, minmax(0.875rem, 1fr))`,
    "--coverage-cols-sm": `minmax(8rem, 13rem) repeat(${columns}, minmax(1.25rem, 1fr)) 2rem`,
    "--coverage-cols-md": `minmax(9rem, 13rem) repeat(${columns}, minmax(1.5rem, 1fr)) 2.5rem 7rem`
  } as CSSProperties;

  return (
    <>
      {open && <GroupDetail group={open} map={map} onClose={closeGroup} />}
      <div className={cn(open ? "hidden" : "grid", "items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]")}>
        <div className="min-w-0 space-y-4 border border-border bg-card p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-2">
            <Legend />
            <InlineNote icon={Sparkles}>Filed by AI from titles, so a few may be off.</InlineNote>
          </div>
          {map.totals.untagged > 0 ? (
            <InlineNote className="px-2">{map.totals.untagged} new {map.totals.untagged === 1 ? "story is" : "stories are"} still being filed.</InlineNote>
          ) : null}
          {/* The grid scrolls sideways on narrow phones; the page never does. */}
          <div className="-mx-1 overflow-x-auto px-1 pb-1">
            <div style={template} className="grid gap-x-0.5 [grid-template-columns:var(--coverage-cols)] sm:gap-x-1 sm:[grid-template-columns:var(--coverage-cols-sm)] md:[grid-template-columns:var(--coverage-cols-md)]">
              {map.areas.map(({ area, groups: areaGroups }) => {
                const covered = areaGroups.filter((group) => group.count > 0).length;
                const titleId = `coverage-area-${area}`;
                return (
                  <section key={area} aria-labelledby={titleId} className="col-span-full mt-5 grid grid-cols-subgrid first:mt-0">
                    <div className="col-span-full grid grid-cols-subgrid items-end border-b border-border px-1 pb-1.5 sm:px-2">
                      <h2 id={titleId} className="flex min-w-0 items-baseline gap-2 text-[15px] font-semibold tracking-[-0.01em] text-foreground">
                        <span className="break-words">{COVERAGE_AREA_LABELS[area]}</span>
                        <span className="shrink-0 font-mono text-xs font-normal tabular-nums text-muted-foreground">
                          {covered}/{areaGroups.length}
                        </span>
                      </h2>
                      {map.columns.map((column) => (
                        <span
                          key={column.key}
                          aria-hidden
                          className={cn(
                            "font-medium uppercase tracking-[0.11em] truncate text-center text-[10px]",
                            column.future ? "text-muted-foreground/60" : "text-muted-foreground"
                          )}
                        >
                          {map.view === "year" ? column.label.slice(0, 1) : column.label.slice(2)}
                          <span className="hidden lg:inline">{map.view === "year" ? column.label.slice(1) : ""}</span>
                        </span>
                      ))}
                      <span aria-hidden className="hidden text-right text-[10px] font-medium uppercase tracking-[0.11em] text-muted-foreground sm:block">#</span>
                      <span aria-hidden className="font-medium uppercase tracking-[0.11em] hidden text-[10px] text-muted-foreground md:block">Last</span>
                    </div>
                    <ul className="col-span-full grid grid-cols-subgrid gap-y-0.5 pt-1">
                      {areaGroups.filter((group) => !isLater(group)).map((group) => (
                        <GroupRow key={group.id} group={group} columns={map.columns} onOpen={openGroup} />
                      ))}
                    </ul>
                    <LaterRows
                      area={area}
                      groups={areaGroups.filter(isLater)}
                      open={expanded.has(area)}
                      onToggle={() => toggleArea(area)}
                      renderRow={(group) => <GroupRow key={group.id} group={group} columns={map.columns} onOpen={openGroup} />}
                    />
                  </section>
                );
              })}
            </div>
          </div>
        </div>

        {/* Phones see the gaps first: they're the answer to "what are we missing?". */}
        <div className="order-first lg:order-none lg:sticky lg:top-[calc(var(--app-header-h,3.5rem)+2rem)] lg:max-h-[calc(100dvh-var(--app-header-h,3.5rem)-6rem)] lg:overflow-y-auto">
          <GapsPanel gaps={map.gaps} gapMonths={gapMonths} onOpen={openGroup} />
        </div>
      </div>
    </>
  );
}
