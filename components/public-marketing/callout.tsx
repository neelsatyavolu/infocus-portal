import type { ReactNode } from "react";
import { renderIcon, type KitIcon } from "@/components/kit/icon";
import { ANCHOR_OFFSET } from "@/components/public-marketing/shared";
import { cn } from "@/src/lib/utils";

/**
 * A titled static note card: an icon and plain words. Unlike the kit Alert it is not a live region, and its title is a real
 * H2 with an id, so it stays in the page outline and can be an anchor target. The box spans its
 * column (edges line up with the cards above); the words stop at a reading width.
 */
export function Callout({
  id,
  title,
  icon,
  className,
  children
}: {
  id: string;
  title: string;
  icon: KitIcon | ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const titleId = `${id}-title`;

  return (
    <section
      id={id}
      aria-labelledby={titleId}
      className={cn("rounded-xl bg-card p-4 md:p-5", ANCHOR_OFFSET, className)}
    >
      <div className="flex items-start gap-3">
        <span className={"mt-0.5 flex shrink-0 text-muted-foreground [&>svg]:size-4"}>{renderIcon(icon, "h-4 w-4")}</span>
        <div className="min-w-0 max-w-[65ch] space-y-1.5">
          <h2 id={titleId} className="text-base font-semibold leading-snug text-foreground">
            {title}
          </h2>
          <div className="text-sm leading-relaxed text-subtle">{children}</div>
        </div>
      </div>
    </section>
  );
}
