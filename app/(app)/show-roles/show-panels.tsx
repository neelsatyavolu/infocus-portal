"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { CheckCircle2, ChevronRight, Shuffle, Wand2 } from "lucide-react";
import { Avatar } from "@/components/kit/avatar";
import { PanelLink, PanelSection } from "@/components/kit/panel";
import { SaveState, StatusTag } from "@/components/kit/status-tag";
import { NamePicker } from "@/components/name-picker";
import { Button, buttonVariants } from "@/components/ui/button";
import { MAX_PACKAGES_PER_SHOW, queuePackageSubtitle } from "@/src/lib/publishing-queue";
import { cn } from "@/src/lib/utils";
import {
  inConfirmationWindow,
  openSlotCount,
  packagesTag,
  roleStatus,
  rolesSummary,
  showManagerOptions,
  type Overview,
  type OverviewPackage,
  type RoleStatus
} from "./show-overview";

export type SavingTarget = "manager" | "anchors" | "confirm" | null;

const PANEL_ACTION_HIT = "h-10!";
const ROW_PAD = "px-4 md:px-5";
const ROW_FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";

/** Keep the section headings outside the sheets, aligned with their actions. */
export function ShowSection({
  id,
  title,
  status,
  actions,
  children
}: {
  id: string;
  title: string;
  status?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="min-w-0">
      <div className="mb-3 flex min-h-10 flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id={`${id}-title`} className="text-xl font-semibold tracking-[-0.01em] md:text-2xl">{title}</h2>
          {status}
        </div>
        {actions}
      </div>
      <div className="@container divide-y divide-border border border-border bg-card">{children}</div>
    </section>
  );
}

function SavingTag({ active }: { active: boolean }) {
  return <SaveState state={active ? "saving" : "idle"} />;
}

/**
 * One anchor slot. The "Anchors" section title names both pickers (an empty one shows its slot as
 * the placeholder), so the slot's own name is only for screen readers: the trigger shows just the chosen name.
 */
function AnchorSlot({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="min-w-0">
      {children}
    </div>
  );
}

/** Show manager and anchors in one card: who is on camera and who runs the show. */
export function CastPanel({
  overview,
  saving,
  onShowManagerChange,
  onAnchorsChange,
  onRandomize
}: {
  overview: Overview;
  saving: SavingTarget;
  onShowManagerChange: (name: string) => void;
  onAnchorsChange: (names: string[]) => void;
  onRandomize: () => void;
}) {
  const busy = saving !== null;
  const manager = overview.showManager ?? { name: "", source: "rotation" as const };
  const anchor1 = overview.anchors[0] ?? "";
  const anchor2 = overview.anchors[1] ?? "";

  return (
    <ShowSection id="show-cast" title="Cast">
      <PanelSection
        id="show-cast-manager"
        className="[&_button]:min-h-10"
        title="Show manager"
        status={
          <>
            <StatusTag>{manager.source === "manual" ? "Manual" : "Rotation"}</StatusTag>
            <SavingTag active={saving === "manager"} />
          </>
        }
        actions={
          manager.source === "manual" ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className={PANEL_ACTION_HIT}
              disabled={busy}
              onClick={() => onShowManagerChange("")}
            >
              Use rotation
            </Button>
          ) : undefined
        }
      >
        {/* The section title names the picker (its trigger only shows the chosen name). */}
        <div
          role="group"
          aria-labelledby="show-cast-manager-title"
          aria-describedby={manager.source === "manual" ? undefined : "show-cast-manager-hint"}
        >
          <NamePicker
            value={manager.name}
            options={showManagerOptions(manager.name, overview.showManagerPool ?? [])}
            placeholder="Show manager"
            disabled={busy}
            onChange={onShowManagerChange}
          />
          {/* Visible, not a hover title, so phones see it too; a hand pick shows Use rotation instead. */}
          {manager.source === "manual" ? null : (
            <p id="show-cast-manager-hint" className="mt-1.5 text-[13px] leading-snug text-muted-foreground">
              Rotates across EPs and APs.
            </p>
          )}
        </div>
      </PanelSection>
      <PanelSection
        id="show-cast-anchors"
        title="Anchors"
        status={<SavingTag active={saving === "anchors"} />}
        className="[&_button]:min-h-10"
        actions={
          <Button type="button" size="sm" variant="outline" className={PANEL_ACTION_HIT} disabled={busy} onClick={onRandomize}>
            <Shuffle aria-hidden />
            Randomize
          </Button>
        }
      >
        <div className="grid gap-3 @lg:grid-cols-2">
          <AnchorSlot label="Anchor 1">
            <NamePicker
              value={anchor1}
              options={overview.members}
              disabledOptions={[anchor2]}
              placeholder="Anchor 1"
              disabled={busy}
              onChange={(value) => onAnchorsChange([value, anchor2])}
            />
          </AnchorSlot>
          <AnchorSlot label="Anchor 2">
            <NamePicker
              value={anchor2}
              options={overview.members}
              disabledOptions={[anchor1]}
              placeholder="Anchor 2"
              disabled={busy}
              onChange={(value) => onAnchorsChange([anchor1, value])}
            />
          </AnchorSlot>
        </div>
      </PanelSection>
    </ShowSection>
  );
}

/** The generator's words; an empty role shows “Unassigned” instead of a tag. */
const ROLE_TAG: Record<RoleStatus, { tone: "success" | "warning"; label: string } | null> = {
  confirmed: { tone: "success", label: "Confirmed" },
  pending: { tone: "warning", label: "Pending" },
  unassigned: null
};

/**
 * The crew for this show, with the generator's per-role status ("confirmed"), and who checked the
 * roles after filming. The two are named apart so the card never says "confirmed" for both.
 */
export function ShowRolesPanel({
  overview,
  daysOut,
  generatorLink
}: {
  overview: Overview;
  daysOut: number;
  generatorLink: string;
}) {
  const summary = rolesSummary(overview);
  const confirmation = overview.rolesConfirmation;
  const footer =
    inConfirmationWindow(daysOut) && confirmation?.confirmedAt ? (
      <span className="flex items-center gap-2 px-4 py-3 text-[13px] text-muted-foreground md:px-5">
        <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--brand-green)]" aria-hidden />
        Checked after filming{confirmation.confirmedBy ? ` by ${confirmation.confirmedBy}` : ""}.
      </span>
    ) : undefined;

  return (
    <ShowSection
      id="show-crew"
      title="Show roles"
      status={<StatusTag tone={summary.tone}>{summary.label}</StatusTag>}
      actions={
        <Link
          href={generatorLink as never}
          className={cn(buttonVariants({ variant: "outline", size: "sm" }), PANEL_ACTION_HIT)}
        >
          <Wand2 aria-hidden />
          <span className="sm:hidden">Generator</span>
          <span className="max-sm:hidden">Open generator</span>
        </Link>
      }
    >
      <dl className="divide-y divide-border">
        {overview.roles.map((role) => {
          const assignee = overview.assignments[role];
          const tag = ROLE_TAG[roleStatus(assignee, overview.confirmed[role])];
          return (
            <div
              key={role}
              className={cn(
                "grid min-h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-3 @md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_7rem]",
                ROW_PAD
              )}
            >
              <dt className="col-start-1 row-start-1 text-sm text-muted-foreground [overflow-wrap:anywhere]">{role}</dt>
              <dd
                className={cn(
                  "col-start-1 row-start-2 flex min-w-0 items-center gap-3 text-[15px] @md:col-start-2 @md:row-start-1",
                  assignee ? "font-medium text-foreground" : "text-muted-foreground"
                )}
              >
                {assignee ? (
                  <>
                    <span aria-hidden className="hidden @md:inline-flex">
                      <Avatar name={assignee} className="bg-brand-green/10 text-brand-green" />
                    </span>
                    <span className="[overflow-wrap:anywhere]">{assignee}</span>
                  </>
                ) : "Unassigned"}
              </dd>
              {tag ? (
                <dd className="col-start-2 row-span-2 row-start-1 flex justify-end @md:col-start-3 @md:row-span-1">
                  <StatusTag tone={tag.tone}>{tag.label}</StatusTag>
                </dd>
              ) : null}
            </div>
          );
        })}
      </dl>
      {footer}
    </ShowSection>
  );
}

function RowIndex({ value }: { value: number }) {
  return (
    <span className="shrink-0 rounded-sm bg-brand-green/10 px-2 py-1 font-mono-broadcast text-[13px] tabular-nums text-brand-green">
      {String(value).padStart(2, "0")}
    </span>
  );
}

function PackageRow({ row, index }: { row: OverviewPackage; index: number }) {
  const rowClass = cn("flex min-h-20 min-w-0 items-center gap-4 py-3", ROW_PAD);
  const topic = <span className="block text-base font-semibold tracking-[-0.01em] text-foreground [overflow-wrap:anywhere]">{row.groupTopic || "Untitled group"}</span>;

  if (row.custom) {
    return (
      <div className={rowClass}>
        <RowIndex value={index} />
        <span className="min-w-0 flex-1">{topic}</span>
        <StatusTag>Custom</StatusTag>
      </div>
    );
  }
  return (
    <Link
      href={`/groups/${row.id}/final-cut` as never}
      className={cn(rowClass, ROW_FOCUS, "transition-colors hover:bg-[var(--ink-3)]")}
    >
      <RowIndex value={index} />
      <span className="min-w-0 flex-1">
        {topic}
        <span className="mt-1 block text-[13px] text-muted-foreground">{queuePackageSubtitle(row)}</span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  );
}

/**
 * A placeholder, not a link: the panel header's "Publishing queue" is the one way to fill it. The
 * dashed box is inset so its index lines up with the package rows' index.
 */
function OpenSlotRow({ index }: { index: number }) {
  return (
    <div className="flex h-full min-h-20 px-2 py-2 md:px-3">
      <div className="flex min-w-0 flex-1 items-center gap-4 rounded-md border border-dashed border-[var(--ink-4)] px-[7px] text-muted-foreground">
        <RowIndex value={index} />
        <span className="min-w-0 flex-1 truncate text-sm">Open slot</span>
      </div>
    </div>
  );
}

/**
 * The show's rundown: queued packages, then the open slots up to the show's limit (so the card
 * keeps its size from show to show). Aired shows list only what ran.
 */
export function PackagesPanel({
  packages,
  showSlots
}: {
  packages: OverviewPackage[];
  showSlots: boolean;
}) {
  const tag = packagesTag(packages.length, MAX_PACKAGES_PER_SHOW);
  const slots = showSlots ? openSlotCount(packages.length, MAX_PACKAGES_PER_SHOW) : 0;
  const cells = [
    ...packages.map((row, index) => <PackageRow key={row.id} row={row} index={index + 1} />),
    ...Array.from({ length: slots }, (_, index) => <OpenSlotRow key={`slot-${index}`} index={packages.length + index + 1} />)
  ];

  return (
    <ShowSection
      id="show-packages"
      title="Packages"
      status={<StatusTag tone={showSlots ? tag.tone : "neutral"}>{showSlots ? tag.label : packages.length}</StatusTag>}
      actions={
        <PanelLink href="/publishing-queue" className={PANEL_ACTION_HIT}>
          Publishing queue
        </PanelLink>
      }
    >
      {cells.length > 0 ? (
        <ol className="divide-y divide-border">
          {cells.map((cell, index) => (
            <li key={cell.key ?? index} className="min-w-0">
              {cell}
            </li>
          ))}
        </ol>
      ) : null}
      {/* Open slots already say so on an upcoming show; this line is for an aired or non-show date. */}
      {cells.length === 0 ? (
        <p className={cn("py-3 text-[13px] text-muted-foreground", ROW_PAD)}>
          Nothing from the publishing queue is assigned to this show yet.
        </p>
      ) : null}
    </ShowSection>
  );
}
