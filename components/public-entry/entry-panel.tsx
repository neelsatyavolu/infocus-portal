import type { ReactNode, Ref } from "react";
import { PanelFooter, PanelHeader } from "@/components/kit/panel";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/src/lib/utils";
import { SmoothHeight } from "@/components/public-entry/motion";

/** Inputs, selects, full-width and primary buttons: one field height, 44px on any touch screen. */
export const ENTRY_CONTROL = "h-field pointer-coarse:h-11";

/** Quiet controls (Resend code, Use a different email, Back, footer controls): 44px on touch, 32px with a mouse. */
export const ENTRY_QUIET_CONTROL = "h-control-sm px-3 text-[13px] pointer-coarse:h-11";

/** The one control in an EntryPanel footer (Sign out, Back home, Submit another): outline, quiet height. */
export const ENTRY_FOOTER_CONTROL = cn(buttonVariants({ variant: "outline" }), ENTRY_QUIET_CONTROL);

/** Side padding shared by every row of an entry panel. */
export const ENTRY_PAD_X = "px-5 md:px-6";

/**
 * A card section for the entry pages: an optional
 * header (title + status tags), the body and an optional footer (a short note on the left, one
 * ENTRY_FOOTER_CONTROL on the right). `ref` + `tabIndex={-1}` let a page move focus to it.
 */
export function EntryPanel({
  title,
  status,
  footer,
  id,
  ref,
  tabIndex,
  className,
  children
}: {
  title?: ReactNode;
  status?: ReactNode;
  footer?: ReactNode;
  id?: string;
  ref?: Ref<HTMLElement>;
  tabIndex?: number;
  className?: string;
  children?: ReactNode;
}) {
  const titleId = id && title ? `${id}-title` : undefined;
  return (
    <section
      id={id}
      ref={ref}
      tabIndex={tabIndex}
      aria-labelledby={titleId}
      className={cn("min-w-0 overflow-hidden rounded-xl bg-card text-card-foreground", className)}
    >
      <SmoothHeight>
        {title || status ? (
          <PanelHeader title={title} titleAs="h2" titleId={titleId} status={status} className={cn(ENTRY_PAD_X, "pt-5")} />
        ) : null}
        {children ? <div className={cn("min-w-0 space-y-4 pb-5", title || status ? "pt-3" : "pt-5", ENTRY_PAD_X)}>{children}</div> : null}
      </SmoothHeight>
      {footer ? <PanelFooter className="px-5 md:px-6">{footer}</PanelFooter> : null}
    </section>
  );
}
