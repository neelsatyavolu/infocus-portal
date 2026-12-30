import Link from "next/link";
import { InlineError } from "@/components/kit/alert";
import { Panel, PanelLink } from "@/components/kit/panel";
import type { ClassOverview } from "@/components/home/executive-groups";
import { cn } from "@/src/lib/utils";

type Cell = { key: string; label: string; count: number; danger?: boolean };

function CountCell({ cell }: { cell: Cell }) {
  const zero = cell.count === 0;
  return (
    <li>
      <Link
        href="/groups"
        className="flex h-full min-w-0 flex-col gap-1.5 rounded-lg px-3 py-2.5 transition-colors hover:bg-well focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span
          className={cn(
            "text-[26px] font-semibold leading-none tracking-[-0.02em]",
            zero ? "text-muted-foreground" : cell.danger ? "text-danger" : "text-foreground"
          )}
        >
          {cell.count}
        </span>
        <span className="text-[13px] leading-snug text-muted-foreground">{cell.label}</span>
      </Link>
    </li>
  );
}

/**
 * The cycle's groups across the page: how many wait in each stage, then (after a gap) how many
 * are behind schedule and how many owe revisions. Every count opens Groups. `overview` is null
 * when the roster didn't load.
 */
export function ExecutiveOverviewPanel({
  overview,
  className,
  title = "Class overview"
}: {
  overview: ClassOverview | null;
  className?: string;
  title?: string;
}) {
  return (
    <Panel
      id="home-overview"
      title={title}
      titleAs="h2"
      count={overview && overview.total > 0 ? overview.total : null}
      padding="none"
      className={className}
      actions={<PanelLink href="/groups">Groups</PanelLink>}
    >
      {!overview ? (
        <InlineError className="px-4 pb-5 pt-1 md:px-6">Couldn&apos;t load the groups. Reload the page to try again.</InlineError>
      ) : overview.total === 0 ? (
        <p className="px-4 pb-5 pt-1 text-sm text-muted-foreground md:px-6">No groups in this cycle yet.</p>
      ) : (
        <div className="grid gap-y-1 px-1 pb-3 md:px-3 md:pb-4 lg:grid-cols-[minmax(0,1fr)_19rem] lg:gap-x-6">
          <ol aria-label="Groups by stage" className="grid min-w-0 grid-cols-4 lg:grid-cols-8">
            {overview.stages.map((stage) => (
              <CountCell key={stage.key} cell={{ key: stage.key, label: stage.label, count: stage.count }} />
            ))}
          </ol>
          <ul aria-label="Groups that need a look" className="grid grid-cols-2">
            <CountCell cell={{ key: "behind", label: "Behind schedule", count: overview.behind, danger: true }} />
            <CountCell cell={{ key: "revisions", label: "Revisions requested", count: overview.revisions, danger: true }} />
          </ul>
        </div>
      )}
    </Panel>
  );
}
