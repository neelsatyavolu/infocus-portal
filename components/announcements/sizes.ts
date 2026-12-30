/**
 * Control heights for the Announcements hub, so every control in one row matches.
 * full height in toolbars, small in section and card rows except on touch screens.
 */
export const TOOLBAR_CONTROL = "h-control";
export const ROW_CONTROL = "h-control-sm pointer-coarse:h-control";

/**
 * The PA editor with its rail beside it. The rail starts at xl, so the editor keeps the width on
 * tablets and small laptops (the full sidebar is open from lg); below xl there is no rail and the
 * page header says who is on the mic.
 */
export const HUB_RAIL_GRID = "grid min-w-0 grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_17rem]";
/** The PA rail's sticky offset, below the app header. */
export const HUB_RAIL_STICKY = "xl:sticky xl:top-[calc(var(--app-header-h,0px)+2rem)]";

/** The Days index leaves a readable column for posts. */
export const FEED_RAIL_GRID =
  "grid min-w-0 grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_15rem]";
export const FEED_RAIL_STICKY = "lg:sticky lg:top-[calc(var(--app-header-h,0px)+2rem)]";

/**
 * A 44px-tall hit area on touch screens for small text links in a line (card meta, header lines),
 * without changing the line's layout (DESIGN.md §10 touch targets).
 */
export const COARSE_HIT_AREA = "relative pointer-coarse:after:absolute pointer-coarse:after:-inset-x-1 pointer-coarse:after:-inset-y-3";
