import type { ReactNode } from "react";
import { ActionBar } from "@/components/kit/action-bar";
import { cn } from "@/src/lib/utils";

const TITLE_CLASS = {
  compact: "display-sm",
  default: "display-md",
  display: "display-lg"
} as const;

/**
 * The page's title (DESIGN.md §10): plain text on the page, its state beside it, one line of
 * context under it, and at most one main action on the right.
 *
 * - `status`: StatusTags beside the title. Status never goes in `actions`.
 * - `actions`: controls only, held to one height. One main button at most, last. Below sm they
 *   take the full width and share it.
 * - `eyebrow`: only for a fact the title doesn't say (which cycle, which show). Never repeat the
 *   section's name.
 * - `size`: `compact` for tool pages that need the height, `display` for landing pages.
 */
export function PageHeader({
  eyebrow,
  status,
  title,
  description,
  actions,
  size = "default",
  className
}: {
  eyebrow?: ReactNode;
  /** StatusTags (stage, Read only, LIVE…), shown after the eyebrow. */
  status?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  size?: "compact" | "default" | "display";
  className?: string;
}) {
  return (
    <section
      className={cn(
        "flex min-w-0 flex-wrap items-end gap-x-6 gap-y-4",
        className
      )}
    >
      <div className="min-w-0 flex-[1_1_320px]">
        {eyebrow ? <div className="eyebrow mb-1 flex min-w-0 flex-wrap items-center gap-2">{eyebrow}</div> : null}
        <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1">
          <h1 className={cn(TITLE_CLASS[size], "min-w-0 break-words")}>{title}</h1>
          {status ? <div className="flex flex-wrap items-center gap-x-3 gap-y-1">{status}</div> : null}
        </div>
        {description ? <div className="mt-1.5 max-w-[70ch] text-[15px] leading-normal text-subtle">{description}</div> : null}
      </div>
      {actions ? (
        <ActionBar fullWidthOnPhone className="sm:justify-end">
          {actions}
        </ActionBar>
      ) : null}
    </section>
  );
}
