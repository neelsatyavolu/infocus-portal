"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { CheckCircle2, ChevronRight, Shuffle, Wand2 } from "lucide-react";
import { Avatar } from "@/components/kit/avatar";
import { Panel, PanelLink, PanelSection } from "@/components/kit/panel";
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

/** Rows in a card: the lines start and end on the title's edges. */
const ROWS = "mx-4 divide-y divide-border md:mx-6";
const ROW_FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";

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
    <Panel id="show-cast" title="Cast" titleAs="h2" padding="lg" divided bodyClassName="@container">
      <PanelSection
        id="show-cast-manager"
        className="pt-1 md:pt-1"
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
        actions={
          <Button type="button" size="sm" variant="outline" disabled={busy} onClick={onRandomize}>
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
    </Panel>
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
      <span className="flex items-center gap-2">
        <CheckCircle2 className="h-4 w-4 shrink-0 text-accent" aria-hidden />
        Checked after filming{confirmation.confirmedBy ? ` by ${confirmation.confirmedBy}` : ""}.
      </span>
    ) : undefined;

  return (
    <Panel
      titleAs="h2"
      padding="none"
      bodyClassName="@container pb-2"
      id="show-crew"
      title="Show roles"
      status={<StatusTag tone={summary.tone}>{summary.label}</StatusTag>}
      footer={footer}
      actions={
        <Link
          href={generatorLink as never}
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          <Wand2 aria-hidden />
          <span className="sm:hidden">Generator</span>
          <span className="max-sm:hidden">Open generator</span>
        </Link>
      }
    >
      <dl className={ROWS}>
        {overview.roles.map((role) => {
          const assignee = overview.assignments[role];
          const tag = ROLE_TAG[roleStatus(assignee, overview.confirmed[role])];
          return (
            <div
              key={role}
              className="grid min-h-[60px] grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-0.5 py-2.5 @md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_6rem]"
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
                      <Avatar name={assignee} />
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
    </Panel>
  );
}

const PACKAGE_ROW = "flex min-h-[60px] min-w-0 items-center gap-3 py-2.5";

function RowIndex({ value }: { value: number }) {
  return <span className="w-4 shrink-0 text-sm text-muted-foreground">{value}</span>;
}

function PackageRow({ row, index }: { row: OverviewPackage; index: number }) {
  const topic = <span className="block text-[15px] font-medium text-foreground [overflow-wrap:anywhere]">{row.groupTopic || "Untitled group"}</span>;

  if (row.custom) {
    return (
      <div className={PACKAGE_ROW}>
        <RowIndex value={index} />
        <span className="min-w-0 flex-1">{topic}</span>
        <StatusTag>Custom</StatusTag>
      </div>
    );
  }
  return (
    <Link
      href={`/groups/${row.id}/final-cut` as never}
      className={cn(PACKAGE_ROW, ROW_FOCUS, "-mx-3 rounded-md px-3 transition-colors hover:bg-well")}
    >
      <RowIndex value={index} />
      <span className="min-w-0 flex-1">
        {topic}
        <span className="mt-0.5 block text-[13px] text-muted-foreground">{queuePackageSubtitle(row)}</span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  );
}

/** A placeholder, not a link: the panel header's "Publishing queue" is the one way to fill it. */
function OpenSlotRow({ index }: { index: number }) {
  return (
    <div className={cn(PACKAGE_ROW, "text-sm text-muted-foreground")}>
      <RowIndex value={index} />
      Open slot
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
    <Panel
      titleAs="h2"
      padding="none"
      bodyClassName="@container pb-2"
      id="show-packages"
      title="Packages"
      status={<StatusTag tone={showSlots ? tag.tone : "neutral"}>{showSlots ? tag.label : packages.length}</StatusTag>}
      actions={
        <PanelLink href="/publishing-queue">
          Publishing queue
        </PanelLink>
      }
    >
      {cells.length > 0 ? (
        <ol className={ROWS}>
          {cells.map((cell, index) => (
            <li key={cell.key ?? index} className="min-w-0">
              {cell}
            </li>
          ))}
        </ol>
      ) : null}
      {/* Open slots already say so on an upcoming show; this line is for an aired or non-show date. */}
      {cells.length === 0 ? (
        <p className="px-4 py-3 text-sm text-muted-foreground md:px-6">
          Nothing from the publishing queue is assigned to this show yet.
        </p>
      ) : null}
    </Panel>
  );
}
