import { cn } from "@/src/lib/utils";

/**
 * Tabs (DESIGN.md §10): a well with a raised highlight on the current one (`data-on`). In-page
 * switches slide it (`glide`, useGlide); page navigation changes it in place (`settle`).
 */
export const TAB_LIST_CLASS =
  "glide flex w-fit min-w-0 max-w-full overflow-x-auto overscroll-x-contain rounded-lg bg-fill p-1 [--glide-bg:var(--raised)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

/** A page's sections, across the top. Add `glide` or `settle`. */
export const SECTION_TABS =
  "flex w-fit min-w-0 max-w-full gap-0.5 overflow-x-auto overscroll-x-contain rounded-lg bg-fill p-1 [--glide-bg:var(--raised)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

export type TabSize = "md" | "lg" | "section";

export function tabItemClass(active: boolean, size: TabSize = "md") {
  if (size === "section") {
    return cn(
      "inline-flex min-h-9 shrink-0 items-center justify-center gap-2 rounded-md px-3 py-1.5 text-sm max-sm:px-2.5 font-medium leading-snug transition-colors max-md:min-h-10",
      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:opacity-50",
      "whitespace-nowrap max-sm:grow",
      active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
    );
  }
  return cn(
    "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md px-3.5 text-sm max-sm:px-2.5 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
    size === "lg" ? "h-9 max-md:h-10" : "h-8 max-md:h-10",
    active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
  );
}
