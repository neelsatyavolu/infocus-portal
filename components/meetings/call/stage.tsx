"use client";

import { useLayoutEffect, type ReactNode } from "react";
import type { PartyTracks } from "partytracks/client";
import type { MeetingE2ee } from "@/src/lib/meetings/client/e2ee";
import {
  DESKTOP_MAX_TILES,
  MOBILE_MAX_TILES,
  WATCH_STAGE_TILE,
  WATCH_TILE_ID,
  fitGrid,
  resolveStage,
  selectVisibleTiles,
  type LayoutMode,
  type StageTile
} from "@/src/lib/meetings/client/layout";
import type { ReceiveQuality } from "@/src/lib/meetings/client/meet-settings";
import { cn } from "@/src/lib/utils";
import { OverflowTile, ParticipantTile, type TileModel } from "./participant-tile";
import { useElementSize } from "./use-element-size";
import { useTileFlip } from "./use-tile-flip";

/** Reduce Motion gives everything a 0.01ms transition, which would hold a tile's old size for a frame. */
const TILE_BOX = "transition-none";
const STRIP_MAX = 6;
/** Watch tile on a portrait phone: 16:9 picture plus room for its 44px top and 80px bottom plates. */
const WATCH_PORTRAIT_ASPECT = 1;
/** 8px gutters everywhere (Tailwind gap-2 / inset-2). */
const GAP = 8;

/**
 * Equal tiles at one aspect ratio, as large as fit, centered as a block; flex-wrap +
 * justify-center centers the last (shorter) row.
 */
function FittedGrid({
  count,
  aspect,
  maxCols,
  onLaidOut,
  children
}: {
  count: number;
  aspect: number;
  maxCols?: number;
  /** The tiles have new places (this grid re-fits on its own when its box changes size). */
  onLaidOut: () => void;
  children: (size: { width: number; height: number }) => ReactNode;
}) {
  const [ref, box] = useElementSize<HTMLDivElement>();
  useLayoutEffect(onLaidOut, [onLaidOut, box]);
  const fit = fitGrid({ count, width: box.width, height: box.height, gap: GAP, aspect, maxCols });
  return (
    <div className="relative h-full w-full">
      <div ref={ref} className="absolute inset-2" aria-hidden />
      <div className="absolute inset-2 flex flex-wrap content-center items-center justify-center gap-2">
        {fit.width > 0 ? children({ width: fit.width, height: fit.height }) : null}
      </div>
    </div>
  );
}

export function Stage({
  tiles,
  mode,
  pinnedId,
  onPin,
  activeSpeakerUid,
  speaking,
  mobile,
  landscape,
  partyTracks,
  e2ee,
  selfTrack,
  hands,
  receive,
  mirrorSelf,
  onOpenPeople,
  watch,
  selfPip,
  stripBelow = false
}: {
  tiles: TileModel[];
  mode: LayoutMode;
  pinnedId: string | null;
  onPin: (id: string | null) => void;
  activeSpeakerUid: string | null;
  speaking: readonly string[];
  mobile: boolean;
  landscape: boolean;
  partyTracks: PartyTracks | null;
  e2ee: MeetingE2ee | null;
  selfTrack: MediaStreamTrack | undefined;
  /** uid → raised-hand queue position. */
  hands: Readonly<Record<string, number>>;
  receive: ReceiveQuality;
  mirrorSelf: boolean;
  onOpenPeople: () => void;
  /** Watch together in progress: renders the shared player for its placement. */
  watch?: (placement: "main" | "grid" | "strip") => ReactNode;
  /** Phone self view, told whether a participant strip is showing so it can sit clear of it. */
  selfPip?: (strip: boolean) => ReactNode;
  /** Participants in a row under the main tile (the grading panel takes the right-hand side). */
  stripBelow?: boolean;
}) {
  const [root, glideTiles] = useTileFlip<HTMLDivElement>();
  useLayoutEffect(glideTiles);

  const peopleTiles: StageTile[] = tiles.map((t) => ({
    id: t.id,
    uid: t.participant.uid,
    isSelf: t.isSelf,
    isScreen: t.isScreen,
    joinedAt: t.participant.joinedAt
  }));
  // Last, so a screen share (the first isScreen tile) still takes the stage unless the watch is pinned.
  const stageTiles = watch ? [...peopleTiles, WATCH_STAGE_TILE] : peopleTiles;
  const byId = new Map(tiles.map((t) => [t.id, t]));
  const stage = resolveStage({ mode, tiles: stageTiles, pinnedId, activeSpeakerUid });
  const portraitPhone = mobile && !landscape;
  // Portrait phones always stack; desktop does while the grading panel is open.
  const stacked = portraitPhone || (stripBelow && !mobile);

  // Strip tiles are fixed sizes (CSS below); their heights pick the simulcast layer.
  const stripHeight = stacked ? 112 : mobile ? 90 : 135;
  const renderTile = (id: string, placement: "main" | "grid" | "strip", style?: { width: number; height: number }) => {
    if (id === WATCH_TILE_ID && watch) {
      return (
        <div key={id} data-flip={id} style={style} className={cn(TILE_BOX, !style && "h-full w-full")}>
          {watch(placement)}
        </div>
      );
    }
    const tile = byId.get(id);
    if (!tile) return null;
    return (
      <div key={id} data-flip={id} style={style} className={cn(TILE_BOX, !style && "h-full w-full")}>
        <ParticipantTile
          tile={tile}
          partyTracks={partyTracks}
          e2ee={e2ee}
          placement={placement}
          tileHeight={style?.height ?? stripHeight}
          receive={receive}
          mirrorSelf={mirrorSelf}
          speaking={speaking.includes(tile.participant.uid)}
          handPosition={tile.isScreen ? undefined : hands[tile.participant.uid]}
          pinned={pinnedId === id}
          onTogglePin={() => onPin(pinnedId === id ? null : id)}
          selfTrack={selfTrack}
          small={placement === "strip"}
        />
      </div>
    );
  };

  if (stage.kind === "grid" || !stage.mainId) {
    const max = mobile ? MOBILE_MAX_TILES : DESKTOP_MAX_TILES;
    const { visible, overflow } = selectVisibleTiles(stageTiles, max, activeSpeakerUid);
    const count = visible.length + (overflow > 0 ? 1 : 0);
    return (
      <div ref={root} className="h-full w-full">
        <FittedGrid onLaidOut={glideTiles} count={count} aspect={portraitPhone ? 3 / 4 : 16 / 9} maxCols={portraitPhone ? 2 : undefined}>
          {(size) => (
            <>
              {visible.map((t) => renderTile(t.id, "grid", size))}
              {overflow > 0 ? (
                <div data-flip="overflow" style={size} className={TILE_BOX}>
                  <OverflowTile count={overflow} onClick={onOpenPeople} />
                </div>
              ) : null}
            </>
          )}
        </FittedGrid>
        {selfPip?.(false)}
      </div>
    );
  }

  const mainId = stage.mainId;
  const others = stageTiles.filter((t) => t.id !== mainId);
  const stripMax = mobile ? MOBILE_MAX_TILES - 1 : STRIP_MAX;
  const { visible, overflow } = selectVisibleTiles(others, stripMax, activeSpeakerUid);
  const showStrip = stage.kind === "sidebar" && others.length > 0;
  // A portrait phone has spare height around a 16:9 tile. The watch-together tile takes a square
  // there, so its top and bottom plates sit in the letterbox above and below the picture instead of
  // covering two thirds of it (the video is object-contain, centered).
  const mainAspect = portraitPhone && mainId === WATCH_TILE_ID ? WATCH_PORTRAIT_ASPECT : 16 / 9;

  return (
    <div ref={root} className="h-full w-full">
      <div className={cn("flex h-full w-full", stacked ? "flex-col" : "flex-row")}>
        <div className="min-h-0 min-w-0 flex-1">
          <FittedGrid onLaidOut={glideTiles} count={1} aspect={mainAspect}>
            {(size) => renderTile(mainId, "main", size)}
          </FittedGrid>
        </div>
        {showStrip ? (
          <div
            aria-label="Other participants"
            className={cn(
              "flex shrink-0 gap-2 overscroll-contain p-2",
              stacked
                ? cn("h-28 flex-row overflow-x-auto pt-0.5", !portraitPhone && "justify-center-safe")
                : // Safe centering: a strip taller than the stage starts at the top and scrolls (plain
                  // justify-center pushed the first tiles above the scroll origin, out of reach).
                  cn("flex-col justify-center-safe overflow-y-auto pl-0", mobile ? "w-40" : "w-60")
            )}
          >
            {visible.map((t) => (
              <div key={t.id} className={cn("aspect-video shrink-0", stacked ? "h-full" : "w-full")}>
                {renderTile(t.id, "strip")}
              </div>
            ))}
            {overflow > 0 ? (
              <div data-flip="overflow" className={cn("aspect-video shrink-0", stacked ? "h-full" : "w-full")}>
                <OverflowTile count={overflow} onClick={onOpenPeople} />
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
      {selfPip?.(showStrip)}
    </div>
  );
}
