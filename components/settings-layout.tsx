"use client";

import { useEffect, useState, type ReactNode } from "react";
import { AlertTriangle, CheckCircle2, type LucideIcon } from "lucide-react";
import { Alert } from "@/components/kit/alert";
import { PanelHeader } from "@/components/kit/panel";
import { SegmentedControl as KitSegmentedControl } from "@/components/kit/segmented-control";
import { CountBadge, StatusTag } from "@/components/kit/status-tag";
import { SECTION_RAIL, tabItemClass } from "@/components/kit/tab-styles";
import { PageHeader } from "@/components/page-header";
import { cn } from "@/src/lib/utils";
import { SmoothHeight } from "@/components/public-entry/motion";

/**
 * Shared layout for Settings and Admin: a section nav, titled sections, and cards of rows.
 * The app shell owns the page width, so this fills the content column (no outer max-width).
 */

export type SettingsNavStatus = { label: string; tone: "ok" | "warn" | "danger" | "neutral" };

export type SettingsNavItem = {
  id: string;
  label: string;
  icon?: LucideIcon;
  badge?: number | null;
  tone?: "danger";
  /** A tag beside the item (OFF, NOT SET, FAILED). On the phone strip warn/danger show as an icon. */
  status?: SettingsNavStatus | null;
};

/** Below the sticky app header: a section counts as current once its top passes this line. */
const ACTIVE_LINE_PX = 156;
/** After a nav click, ignore scroll updates this long so the clicked item stays highlighted. */
const CLICK_HOLD_MS = 600;

/** True when the page's scroller (not an inner list) has been scrolled to its end. A page that fits, or a scroller at the top, is not. */
function pageAtBottom(target: EventTarget | null, firstSection: HTMLElement) {
  const element = target instanceof Element ? target : document.scrollingElement;
  if (!element || !element.contains(firstSection)) return false;
  return element.scrollTop > 0 && element.scrollTop + element.clientHeight >= element.scrollHeight - 2;
}

/** The section whose top last passed the header, or the last section once scrolled to the bottom. */
function useActiveSection(key: string) {
  const [active, setActive] = useState(key.split("|")[0] ?? "");
  const [heldUntil, setHeldUntil] = useState(0);

  useEffect(() => {
    const ids = key.split("|").filter(Boolean);

    function update(event?: Event) {
      if (Date.now() < heldUntil) return;
      const sections = ids
        .map((id) => document.getElementById(id))
        .filter((element): element is HTMLElement => element !== null);
      if (sections.length === 0) return;
      const passed = sections.filter((element) => element.getBoundingClientRect().top <= ACTIVE_LINE_PX);
      const current = pageAtBottom(event?.target ?? null, sections[0])
        ? sections[sections.length - 1]
        : passed[passed.length - 1] ?? sections[0];
      setActive(current.id);
    }

    // Capture catches the Portal's inner scroll container (lg) as well as the window (phones).
    const frame = window.requestAnimationFrame(() => update());
    document.addEventListener("scroll", update, { capture: true, passive: true });
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener("scroll", update, { capture: true });
    };
  }, [key, heldUntil]);

  function select(id: string) {
    setHeldUntil(Date.now() + CLICK_HOLD_MS);
    setActive(id);
  }

  return [active, select] as const;
}

function NavStatus({ status }: { status: SettingsNavStatus }) {
  const alert = status.tone === "warn" || status.tone === "danger";
  return (
    <>
      <span className="hidden max-w-full xl:inline-flex">
        <StatusTag size="sm" tone={status.tone} wrap>
          {status.label}
        </StatusTag>
      </span>
      {alert ? (
        <AlertTriangle
          aria-hidden
          className={cn("size-4 shrink-0 xl:hidden", status.tone === "danger" ? "text-danger" : "text-warning")}
        />
      ) : null}
      <span className="sr-only xl:hidden">{status.label}</span>
    </>
  );
}

/** Jump to sections without unmounting forms or losing edits. */
export function SectionLinks({ nav, label }: { nav: SettingsNavItem[]; label: string }) {
  const [active, setActive] = useActiveSection(nav.map((item) => item.id).join("|"));
  return (
    <nav aria-label={label} className={cn(SECTION_RAIL, "max-xl:sticky max-xl:top-[calc(var(--app-header-h,0px)+1.5rem)] max-xl:z-20")}>
      {nav.map(({ icon: Icon, ...item }) => {
        const current = active === item.id;
        return (
          <a
            key={item.id}
            href={`#${item.id}`}
            onClick={() => setActive(item.id)}
            aria-current={current ? "location" : undefined}
            data-on={current ? "" : undefined}
            className={cn(tabItemClass(current, "rail"), item.tone === "danger" && !current && "text-danger")}
          >
            {Icon && <Icon className="hidden size-4 shrink-0 xl:block" aria-hidden />}
            <span className="min-w-0 xl:flex-1">{item.label}</span>
            {item.status ? <NavStatus status={item.status} /> : null}
            {item.badge ? <CountBadge count={item.badge} tone={current ? "onBrand" : "neutral"} /> : null}
          </a>
        );
      })}
    </nav>
  );
}

export function SettingsLayout({
  header,
  nav,
  children
}: {
  header: ReactNode;
  nav: SettingsNavItem[];
  children: ReactNode;
}) {
  return (
    <div className="route-enter grid w-full items-start gap-6 xl:grid-cols-[15rem_minmax(0,1fr)]">
      <SectionLinks nav={nav} label="Settings sections" />
      <div className="@container min-w-0 space-y-12">
        {header}
        {children}
      </div>
    </div>
  );
}

/**
 * The page title for Settings: the shared PageHeader. `status` holds tags ("3 pending") beside the
 * title; `actions` holds controls. `meta` is the older name for status
 * and goes to the same place, so tags are never stretched into button-sized blocks.
 */
export function SettingsHeader({
  eyebrow,
  title,
  description,
  status,
  meta,
  actions
}: {
  eyebrow?: ReactNode;
  title: string;
  description?: ReactNode;
  status?: ReactNode;
  /** @deprecated Use `status`. */
  meta?: ReactNode;
  actions?: ReactNode;
}) {
  const tags =
    status && meta ? (
      <>
        {status}
        {meta}
      </>
    ) : (
      status ?? meta
    );
  return <PageHeader eyebrow={eyebrow} status={tags} title={title} description={description} actions={actions} />;
}

export function SettingsSection({
  id,
  title,
  description,
  status,
  actions,
  children
}: {
  id: string;
  title: string;
  description?: ReactNode;
  /** StatusTags right after the title ("2 waiting", "Failed"). Never in `actions`. */
  status?: ReactNode;
  /** Small controls or a SaveStatus, on the right. */
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24 space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <div className="flex min-h-8 flex-wrap items-center gap-x-3 gap-y-1">
            <h2
              id={`${id}-title`}
              className="text-xl font-semibold leading-snug tracking-[-0.01em] text-foreground"
            >
              {title}
            </h2>
            {status}
          </div>
          {description ? <p className="mt-0.5 max-w-2xl text-sm text-muted-foreground">{description}</p> : null}
        </div>
        {actions ? <div className="flex min-h-8 flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      {children}
    </section>
  );
}

/** A card whose children are separated by hairlines. It glides when its content changes height. */
export function SettingsPanel({
  className,
  children
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-xl bg-card">
      <SmoothHeight>
        <div className={cn("divide-y divide-border", className)}>{children}</div>
      </SmoothHeight>
    </div>
  );
}

/** Free-form content inside a panel, with the same padding as a row. */
export function SettingsPanelBody({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("px-4 py-4 md:px-6", className)}>{children}</div>;
}

/** A panel's header row (title, status tags, h-8 actions) with the row padding. */
export function SettingsPanelHeader(props: Omit<Parameters<typeof PanelHeader>[0], "className">) {
  return <PanelHeader {...props} className="px-4 py-3 md:px-6" />;
}

/**
 * One setting: label and help text on the left, its control on the right (stacked on phones).
 * `inline` keeps a compact control (switch, segmented) on the right at every width.
 */
export function SettingsRow({
  title,
  description,
  htmlFor,
  inline = false,
  className,
  children
}: {
  title: ReactNode;
  description?: ReactNode;
  htmlFor?: string;
  inline?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const titleClass = "block text-sm font-medium text-foreground";

  return (
    <div
      className={cn(
        "flex px-4 py-4 md:px-6",
        inline
          ? "flex-row items-center justify-between gap-4 sm:gap-6"
          : "flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6",
        className
      )}
    >
      <div className="min-w-0 sm:max-w-xl">
        {htmlFor ? (
          <label htmlFor={htmlFor} className={titleClass}>
            {title}
          </label>
        ) : (
          <div className={titleClass}>{title}</div>
        )}
        {description ? <div className="mt-0.5 text-[13px] leading-snug text-muted-foreground">{description}</div> : null}
      </div>
      {children ? (
        <div className={cn("flex min-w-0 flex-wrap items-center gap-2 sm:shrink-0 sm:justify-end", inline && "shrink-0 justify-end")}>
          {children}
        </div>
      ) : null}
    </div>
  );
}

/**
 * Equal-height cells in columns inside a SettingsPanel, with a hairline between rows (Appearance,
 * link cells, benefit lists). Columns follow the content column's width (container queries).
 */
export function SettingsGrid({ columns = 2, className, children }: { columns?: 2 | 3; className?: string; children: ReactNode }) {
  return (
    <div className="overflow-hidden">
      <div
        className={cn(
          "-mb-px grid *:border-b *:border-border",
          columns === 3 ? "@2xl:grid-cols-2 @4xl:grid-cols-3" : "@2xl:grid-cols-2",
          className
        )}
      >
        {children}
      </div>
    </div>
  );
}

/** One SettingsGrid cell: title and help, then the control (or beside it with `inline`). */
export function SettingsCell({
  id,
  title,
  description,
  htmlFor,
  inline = false,
  className,
  children
}: {
  id?: string;
  title: ReactNode;
  description?: ReactNode;
  htmlFor?: string;
  inline?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const titleClass = "block text-sm font-medium text-foreground";
  return (
    <div
      id={id}
      className={cn(
        "flex h-full min-w-0 gap-3 px-4 py-4 md:px-6",
        inline ? "flex-row items-center justify-between" : "flex-col",
        className
      )}
    >
      <div className="min-w-0">
        {htmlFor ? (
          <label htmlFor={htmlFor} className={titleClass}>
            {title}
          </label>
        ) : (
          <div className={titleClass}>{title}</div>
        )}
        {description ? <div className="mt-0.5 text-[13px] leading-snug text-muted-foreground">{description}</div> : null}
      </div>
      {children ? <div className={cn("flex min-w-0 flex-wrap items-center gap-2", inline ? "shrink-0" : "mt-auto")}>{children}</div> : null}
    </div>
  );
}

/**
 * A small set of mutually exclusive options (the kit SegmentedControl with this file's older
 * props). The outer box is as tall as a button, so they line up in a row.
 */
export function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
  size = "default"
}: {
  label: string;
  value: T;
  options: Array<{ value: T; label: string; icon?: ReactNode }>;
  onChange: (value: T) => void;
  size?: "default" | "sm";
}) {
  return (
    <KitSegmentedControl
      ariaLabel={label}
      value={value}
      options={options}
      onChange={onChange}
      size={size === "sm" ? "sm" : "md"}
    />
  );
}

/** Banner for a save result: an icon and words (the kit Alert). */
export function SettingsNotice({
  tone,
  onDismiss,
  children
}: {
  tone: "error" | "success";
  onDismiss?: () => void;
  children: ReactNode;
}) {
  return (
    <Alert tone={tone === "error" ? "danger" : "success"} compact onDismiss={onDismiss}>
      {children}
    </Alert>
  );
}

/** Quiet inline save status for a section's header ("Loading…", "Saved"). `pending` hides the check mark. */
export function SaveStatus({ text, pending = false }: { text: string; pending?: boolean }) {
  return (
    <span aria-live="polite" className="inline-flex min-h-5 items-center gap-1.5 text-xs text-muted-foreground">
      {text && !pending ? <CheckCircle2 className="h-3.5 w-3.5 text-accent" aria-hidden="true" /> : null}
      {text}
    </span>
  );
}
