/*
 * Run mode's top-bar look, shared by run mode and its loading screen (kept out of
 * teleprompter-run-mode.tsx so the loading screen doesn't pull that chunk in). Always the
 * dark planes regardless of theme, so literal hexes.
 */

/** Top-bar buttons, 16px icons: the bar's full height below lg and on touch screens, 28px from lg up. */
export const BAR_BUTTON_CLASS =
  "inline-flex h-control w-9 shrink-0 items-center justify-center rounded-md text-[#C3CAC5] transition-colors hover:bg-[#2D322D] hover:text-soft-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2BB36E] lg:h-7 lg:w-7 lg:pointer-coarse:h-9 lg:pointer-coarse:w-9";

/** Pickers on the bar: 28px, 32px on touch screens, 40px in the phone's own row (room for a name on two lines). */
export const BAR_SELECT_CLASS =
  "relative inline-flex h-7 min-w-0 items-center gap-1.5 rounded-md bg-[#2D322D] px-2 text-[13px] font-medium leading-4 text-soft-white has-focus-visible:ring-2 has-focus-visible:ring-[#2BB36E] has-[select:disabled]:opacity-50 pointer-coarse:h-8 max-sm:h-10";

/** The bar itself: one row, one control tall. Phones get a second row, for the show and section names. */
export const BAR_CLASS =
  "relative z-20 flex h-(--run-bar-h) shrink-0 items-center gap-x-2 max-sm:flex-wrap bg-[#191C19] px-2 text-soft-white";

/** The settings panel opens 8px under the bar. */
export const BAR_PANEL_TOP_CLASS = "top-[calc(var(--run-bar-h)+8px)]";

/** The run-mode surface. */
export const RUN_MODE_ROOT_CLASS =
  "fixed inset-0 z-[130] flex flex-col bg-[#0F110F] font-sans text-soft-white antialiased [--run-bar-h:var(--control-h)] [color-scheme:dark] max-sm:[--run-bar-h:calc(var(--control-h)*2)]";
