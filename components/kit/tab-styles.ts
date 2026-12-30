import { cn } from "@/src/lib/utils";

/**
 * Tabs (DESIGN.md §10): a well with a raised highlight that glides to the current one (useGlide,
 * `data-on` on the current item). Page sections use the same strip, which becomes a plain left
 * rail from xl, where the highlight is the selected plane.
 */
export const TAB_LIST_CLASS =
  "glide flex w-fit min-w-0 max-w-full overflow-x-auto overscroll-x-contain rounded-lg bg-fill p-1 [--glide-bg:var(--raised)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

export const SECTION_RAIL = cn(
  "glide flex w-fit min-w-0 max-w-full gap-0.5 overflow-x-auto overscroll-x-contain rounded-lg bg-fill p-1 [--glide-bg:var(--raised)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
  "xl:sticky xl:top-[calc(var(--app-header-h,0px)+2rem)] xl:max-h-[calc(100dvh-var(--app-header-h,0px)-6rem)] xl:w-full xl:flex-col xl:self-start xl:overflow-y-auto xl:bg-transparent xl:p-0 xl:[--glide-bg:var(--selected)]"
);

export type TabSize = "md" | "lg" | "rail";

export function tabItemClass(active: boolean, size: TabSize = "md") {
  if (size === "rail") {
    return cn(
      "inline-flex min-h-9 shrink-0 items-center justify-center gap-2 rounded-md px-3 py-1.5 text-sm max-sm:px-2.5 font-medium leading-snug transition-colors max-md:min-h-10",
      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:opacity-50",
      "max-sm:grow xl:w-full xl:justify-start xl:px-2.5 xl:py-2 xl:text-left xl:whitespace-normal",
      active ? "text-foreground" : "text-muted-foreground hover:text-foreground xl:hover:bg-well"
    );
  }
  return cn(
    "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md px-3.5 text-sm max-sm:px-2.5 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
    size === "lg" ? "h-9 max-md:h-10" : "h-8 max-md:h-10",
    active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
  );
}
