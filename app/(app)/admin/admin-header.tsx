import type { ReactNode } from "react";
import { PageHeader } from "@/components/page-header";
import type { AdminView } from "./admin-views";
import type { ContextItem } from "./admin-status";
import { formatRoleLabel, type PlatformRole } from "./admin-types";

const VIEWS: Record<AdminView, { title: string; description: string }> = {
  overview: { title: "Admin Dashboard", description: "Review access requests and check Portal services." },
  people: { title: "People", description: "Manage who can sign in and review the producer team." },
  "school-year": { title: "School year", description: "Set up cycles, calendar dates and class rules." },
  system: { title: "System", description: "Check connected accounts, backups and reset options." }
};

const LINK_CLASS =
  "rounded-sm font-medium text-foreground underline decoration-border underline-offset-4 transition-colors hover:decoration-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function ContextLink({ target, onNavigate, children }: { target: string; onNavigate: (target: string) => void; children: ReactNode }) {
  return (
    <a
      href={`#${target}`}
      onClick={(event) => {
        event.preventDefault();
        onNavigate(target);
      }}
      className={LINK_CLASS}
    >
      {children}
    </a>
  );
}

/**
 * The Admin page title. The context line says what needs someone right now (access requests,
 * a paused integration, a failed backup or calendar check), each a link to where it's fixed;
 * otherwise what Admin is for. Your role is a chip beside the title.
 */
export function AdminHeader({
  view = "overview",
  role,
  context,
  onNavigate,
  actions
}: {
  view?: AdminView;
  role?: PlatformRole | null;
  /** Leave out to show what Admin is for (Overview already shows every status below). */
  context?: { shown: ContextItem[]; more: number };
  onNavigate?: (target: string) => void;
  actions?: ReactNode;
}) {
  let line: ReactNode = VIEWS[view].description;
  if (context && onNavigate && context.shown.length > 0) {
    line = (
      <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
        {context.shown.map((item) => (
          <ContextLink key={item.key} target={item.target} onNavigate={onNavigate}>
            {item.label}
          </ContextLink>
        ))}
        {context.more > 0 ? (
          <ContextLink target="overview" onNavigate={onNavigate}>
            {`+${context.more} more`}
          </ContextLink>
        ) : null}
      </span>
    );
  }

  return (
    <PageHeader
      status={
        role !== undefined ? (
          <span className="rounded-full bg-fill px-2.5 py-1 text-[13px] leading-none text-subtle">
            <span className="sr-only">Your role: </span>
            {formatRoleLabel(role)}
          </span>
        ) : null
      }
      title={VIEWS[view].title}
      description={line}
      actions={actions}
    />
  );
}
