import type { ReactNode } from "react";
import { TABLE_CHROME } from "@/components/kit/data-table";
import { StatusTag } from "@/components/kit/status-tag";
import { MoveTag } from "@/components/thanksgiving/harvest-board";
import { CHRISTMAS_GAME, CHRISTMAS_KINDS, type ChristmasDisqualifiedEntry, type ChristmasKind, type ChristmasRankedEntry } from "@/src/lib/christmas-board";
import type { RankMove } from "@/src/lib/thanksgiving-standings";
import { cn } from "@/src/lib/utils";
import { CocoaSprite, GiftSprite, GingerbreadSprite, TreeStarSprite } from "./sprites";

const ICONS: Record<ChristmasKind, () => ReactNode> = {
  gifts: () => <GiftSprite variant={0} />,
  gingerbread: () => <GingerbreadSprite />,
  cocoa: () => <CocoaSprite />,
  stars: () => <TreeStarSprite />
};

function KindIcon({ kind }: { kind: ChristmasKind }) {
  return <span className="inline-flex h-4 w-4 shrink-0 [&>svg]:h-full [&>svg]:w-full">{ICONS[kind]()}</span>;
}

const NUMBER = "font-mono-broadcast tabular-nums";

/**
 * The Christmas leaderboard as a table: rank, name, points, then one column per kind (a shooting
 * star counts five). `compact` (the popup) keeps rank, name and points. The viewer's row is
 * marked; disqualified accounts follow the ranks, unranked, struck through.
 */
export function ChristmasBoard({
  rows,
  disqualified = [],
  viewerId,
  compact = false,
  moves
}: {
  rows: readonly ChristmasRankedEntry[];
  disqualified?: readonly ChristmasDisqualifiedEntry[];
  viewerId: string | null;
  compact?: boolean;
  moves?: Readonly<Record<string, RankMove>>;
}) {
  const kinds = compact ? [] : CHRISTMAS_KINDS;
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
              Points
            </th>
            {kinds.map((kind) => (
              <th key={kind} scope="col" className="text-right!">
                <span className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
                  <KindIcon kind={kind} />
                  {CHRISTMAS_GAME.labels[kind]}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const mine = row.userId === viewerId;
            return (
              <tr key={row.userId} className={cn(mine && "bg-selected hover:bg-selected!")} aria-current={mine ? "true" : undefined}>
                <td className={cn(NUMBER, "text-muted-foreground")}>{row.rank}</td>
                <td className="min-w-32 max-w-[16rem] break-words font-medium text-foreground md:min-w-52">
                  {row.name}
                  {mine ? <span className="ml-2 text-xs font-normal text-muted-foreground">You</span> : null}
                  <MoveTag move={moves?.[row.userId]} />
                </td>
                <td className={cn(NUMBER, "text-right text-foreground")}>{row.total}</td>
                {kinds.map((kind) => (
                  <td key={kind} className={cn(NUMBER, "text-right text-subtle")}>
                    {row[kind]}
                  </td>
                ))}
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
              {kinds.map((kind) => (
                <td key={kind} className={cn(NUMBER, "text-right line-through")}>
                  {row[kind]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
