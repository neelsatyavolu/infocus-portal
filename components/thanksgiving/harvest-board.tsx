import type { ComponentType } from "react";
import { Medal } from "lucide-react";
import { TABLE_CHROME } from "@/components/kit/data-table";
import { StatusTag } from "@/components/kit/status-tag";
import {
  HARVEST_KINDS,
  HARVEST_LABELS,
  type DisqualifiedEntry,
  type HarvestKind,
  type RankedEntry
} from "@/src/lib/thanksgiving-board";
import { cn } from "@/src/lib/utils";
import type { RankMove } from "@/src/lib/thanksgiving-standings";
import { GoldenLeafSprite, LeafSprite, PieSprite, TurkeySprite, WishboneSprite } from "./sprites";

function LeafIcon({ className }: { className?: string }) {
  return <LeafSprite variant={1} className={className} />;
}

/** A pardoned turkey gets a medal. */
function PardonIcon({ className }: { className?: string }) {
  return <Medal aria-hidden className={cn(className, "text-accent")} />;
}

const KIND_ICONS: Record<HarvestKind, ComponentType<{ className?: string }>> = {
  leaves: LeafIcon,
  goldenLeaves: GoldenLeafSprite,
  pies: PieSprite,
  wishbones: WishboneSprite,
  giantTurkeys: TurkeySprite,
  pardons: PardonIcon
};

const NUMBER = "font-mono-broadcast tabular-nums";

/** ▲3 / ▼1 / New since 24 hours ago; nothing when the place hasn't changed. */
export function MoveTag({ move }: { move: RankMove | undefined }) {
  if (move === undefined || move === 0) return null;
  if (move === "new") {
    return (
      <StatusTag tone="neutral" size="sm" className="ml-2" title="Not on the board 24 hours ago">
        New
      </StatusTag>
    );
  }
  const up = move > 0;
  return (
    <span
      className={cn(NUMBER, "ml-2 text-xs", up ? "text-accent" : "text-muted-foreground")}
      title={`${up ? "Up" : "Down"} ${Math.abs(move)} since 24 hours ago`}
    >
      <span aria-hidden>{up ? "▲" : "▼"}</span>
      {Math.abs(move)}
      <span className="sr-only">{` ${up ? "up" : "down"} since yesterday`}</span>
    </span>
  );
}

/**
 * The Thanksgiving leaderboard as a table: rank, name, total, then one column per kind of catch.
 * `compact` (the popup) keeps rank, name and total only. The viewer's row is marked. Disqualified
 * accounts follow the ranks, unranked, with their total struck through. Total is points (golden
 * leaves count 5, harvest hour doubles); Bonus is harvest hour's extra. `moves` marks how far each
 * ranked person moved since 24 hours ago.
 */
export function HarvestBoard({
  rows,
  disqualified = [],
  viewerId,
  compact = false,
  moves
}: {
  rows: readonly RankedEntry[];
  disqualified?: readonly DisqualifiedEntry[];
  viewerId: string | null;
  compact?: boolean;
  moves?: Readonly<Record<string, RankMove>>;
}) {
  return (
    <div className={cn("overflow-x-auto", compact ? "rounded-lg bg-well" : "rounded-xl bg-card")}>
      <table className={cn(TABLE_CHROME, "[&_tbody_tr:hover]:bg-transparent", !compact && "md:[&_td:first-child]:pl-6 md:[&_td:last-child]:pr-6 md:[&_th:first-child]:pl-6 md:[&_th:last-child]:pr-6")}>
        <thead>
          <tr>
            <th scope="col" className="w-14">
              #
            </th>
            <th scope="col">
              Name
            </th>
            <th scope="col" className="text-right!">
              Total
            </th>
            {compact
              ? null
              : HARVEST_KINDS.map((kind) => {
                  const Icon = KIND_ICONS[kind];
                  return (
                    <th key={kind} scope="col" className="text-right!">
                      <span className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap max-xl:my-2 max-xl:flex-col max-xl:items-end max-xl:gap-1 max-xl:whitespace-normal">
                        <Icon className="h-4 w-4 shrink-0" />
                        {HARVEST_LABELS[kind]}
                      </span>
                    </th>
                  );
                })}
            {compact ? null : (
              <th scope="col" className="text-right!" title="Harvest hour's extra points">
                Bonus
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const mine = row.userId === viewerId;
            return (
              <tr key={row.userId} className={cn(mine && "bg-selected hover:bg-selected!")} aria-current={mine ? "true" : undefined}>
                <td className={cn(NUMBER, "text-muted-foreground")}>{row.rank}</td>
                <td className="min-w-32 max-w-[16rem] break-words font-medium text-foreground md:min-w-60">
                  {row.name}
                  {mine ? <span className="ml-2 text-xs font-normal text-muted-foreground">You</span> : null}
                  <MoveTag move={moves?.[row.userId]} />
                </td>
                <td className={cn(NUMBER, "text-right text-foreground")}>{row.total}</td>
                {compact
                  ? null
                  : HARVEST_KINDS.map((kind) => (
                      <td key={kind} className={cn(NUMBER, "text-right text-subtle")}>
                        {row[kind]}
                      </td>
                    ))}
                {compact ? null : (
                  <td className={cn(NUMBER, "text-right text-subtle")}>{row.bonus > 0 ? `+${row.bonus}` : 0}</td>
                )}
              </tr>
            );
          })}
          {disqualified.map((row) => (
            <tr key={row.userId} className="text-muted-foreground">
              <td className={NUMBER}>
                <span aria-hidden>–</span>
                <span className="sr-only">Not ranked</span>
              </td>
              <td className="max-w-[16rem]">
                <span className="flex min-w-0 items-center gap-2">
                  <span className="truncate">{row.name}</span>
                  {row.userId === viewerId ? <span className="text-xs">You</span> : null}
                  <StatusTag tone="danger" size="sm" title="Caught by the leaderboard's cheat checks">
                    Disqualified
                  </StatusTag>
                </span>
              </td>
              <td className={cn(NUMBER, "text-right line-through")}>{row.total}</td>
              {compact
                ? null
                : HARVEST_KINDS.map((kind) => (
                    <td key={kind} className={cn(NUMBER, "text-right line-through")}>
                      {row[kind]}
                    </td>
                  ))}
              {compact ? null : <td className={cn(NUMBER, "text-right line-through")}>{row.bonus}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
