import { cn } from "@/src/lib/utils";

/**
 * Inline views use a 2px underline. Page sections use a left rail that becomes a strip on smaller screens.
 */
export const TAB_LIST_CLASS =
  "flex min-w-0 gap-6 overflow-x-auto overscroll-x-contain border-b border-border [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

export const SECTION_RAIL = cn(
  "flex min-w-0 gap-1 overflow-x-auto overscroll-x-contain rounded-md border border-border bg-card p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
  "xl:sticky xl:top-[calc(var(--app-header-h,0px)+2rem)] xl:max-h-[calc(100dvh-var(--app-header-h,0px)-6rem)] xl:flex-col xl:self-start xl:overflow-y-auto"
);

export type TabSize = "md" | "lg" | "rail";

export function tabItemClass(active: boolean, size: TabSize = "md") {
  if (size === "rail") {
    return cn(
      "inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-md px-2 py-2 text-[13px] font-medium leading-snug transition-colors sm:text-sm",
      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:opacity-50",
      "max-sm:grow xl:w-full xl:justify-start xl:text-left xl:whitespace-normal",
      active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-[var(--ink-3)] hover:text-foreground"
    );
  }
  return cn(
    "-mb-px inline-flex shrink-0 items-center gap-2 border-b-2 px-0.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
    size === "lg" ? "h-12" : "h-10",
    active
      ? "border-[var(--brand-green)] font-medium text-foreground"
      : "border-transparent text-muted-foreground hover:text-foreground"
  );
}
