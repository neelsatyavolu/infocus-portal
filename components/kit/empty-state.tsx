import type { ReactNode } from "react";
import { OctagonAlert, RotateCw } from "lucide-react";
import { ActionBar } from "@/components/kit/action-bar";
import { renderIcon, type KitIcon } from "@/components/kit/icon";
import { Spinner } from "@/components/kit/spinner";
import { Button } from "@/components/ui/button";
import { cn } from "@/src/lib/utils";

export type EmptyStateSize = "page" | "panel" | "inline";

/**
 * THE empty / error / not-found state (DESIGN.md §10): a monochrome icon, one SemiBold line,
 * one muted line, optional mono meta, and at most one primary action.
 * - `page`: a whole view is empty (28px icon).
 * - `panel`: inside a card or list (24px icon). Default.
 * - `inline`: one compact row for filter-empty results.
 */
export function EmptyState({
  icon,
  eyebrow,
  title,
  description,
  meta,
  action,
  tone = "neutral",
  size = "panel",
  align = "center",
  role,
  className
}: {
  icon?: KitIcon | ReactNode;
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  /** Small mono detail ("Last checked 10:42"). */
  meta?: ReactNode;
  /** h-9 button(s). Use outline when the page header already holds the primary. */
  action?: ReactNode;
  tone?: "neutral" | "danger";
  size?: EmptyStateSize;
  align?: "center" | "start";
  role?: "status" | "alert";
  className?: string;
}) {
  const iconTone = tone === "danger" ? "text-danger" : "text-muted-foreground";

  if (size === "inline") {
    return (
      <div role={role} className={cn("flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 text-sm", className)}>
        {icon ? <span className={cn("flex shrink-0 [&>svg]:size-4", iconTone)}>{renderIcon(icon, "h-4 w-4")}</span> : null}
        <p className="min-w-0 flex-1">
          <span className="font-medium text-foreground">{title}</span>
          {description ? <span className="text-muted-foreground"> {description}</span> : null}
        </p>
        {action ? <ActionBar size="sm">{action}</ActionBar> : null}
      </div>
    );
  }

  const page = size === "page";
  return (
    <div
      role={role}
      className={cn(
        "flex min-w-0 flex-col gap-3",
        align === "center" ? "items-center text-center" : "items-start text-left",
        page ? "px-4 py-14 md:py-20" : "px-4 py-10",
        className
      )}
    >
      {icon ? (
        <span className={cn("flex", page ? "[&>svg]:size-7" : "[&>svg]:size-6", iconTone)}>
          {renderIcon(icon, page ? "h-7 w-7" : "h-6 w-6")}
        </span>
      ) : null}
      <div className={cn("min-w-0 space-y-1", align === "center" && "max-w-md")}>
        {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
        <p className={cn("text-foreground", page ? "text-lg font-semibold tracking-[-0.01em]" : "text-[15px] font-medium")}>{title}</p>
        {description ? <div className="text-sm text-muted-foreground">{description}</div> : null}
        {meta ? <p className="pt-1 font-mono-broadcast text-xs tabular-nums text-muted-foreground">{meta}</p> : null}
      </div>
      {action ? (
        <ActionBar className={cn("pt-1", align === "center" && "justify-center")}>{action}</ActionBar>
      ) : null}
    </div>
  );
}

/** A failed load: Danger icon, what went wrong, and "Try again". */
export function ErrorState({
  title = "Couldn't load this",
  message,
  onRetry,
  retryLabel = "Try again",
  busy = false,
  size = "panel",
  className
}: {
  title?: ReactNode;
  message?: ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
  busy?: boolean;
  size?: EmptyStateSize;
  className?: string;
}) {
  return (
    <EmptyState
      role="alert"
      tone="danger"
      icon={OctagonAlert}
      title={title}
      description={message}
      size={size}
      className={className}
      action={
        onRetry ? (
          <Button type="button" variant="outline" size={size === "inline" ? "sm" : "default"} onClick={onRetry} disabled={busy}>
            {busy ? <Spinner /> : <RotateCw aria-hidden />}
            {retryLabel}
          </Button>
        ) : null
      }
    />
  );
}
