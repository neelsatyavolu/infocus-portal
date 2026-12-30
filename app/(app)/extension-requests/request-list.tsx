"use client";

import { useId } from "react";
import { ChevronDown, Hourglass, RotateCw } from "lucide-react";
import { Alert } from "@/components/kit/alert";
import { EmptyState } from "@/components/kit/empty-state";
import { Reveal, useCascade } from "@/components/kit/motion";
import { LoadingRegion, Skeleton } from "@/components/kit/skeleton";
import { Spinner } from "@/components/kit/spinner";
import { Button } from "@/components/ui/button";
import { cn } from "@/src/lib/utils";
import type { RequestActions } from "./request-actions";
import { LIST_LABEL, RequestListHeader, RequestRow } from "./request-row";
import type { FilterValue, RequestView } from "./request-view";
import { useMovingRows, type ListRow } from "./use-moving-rows";

/** The list card is the container the rows' column layout queries (see ROW_GRID in request-row.tsx). */
const CARD = "@container overflow-hidden rounded-xl bg-card";

const FILTER_EMPTY: Record<FilterValue, string> = {
  "needs-you": "Nothing needs you right now.",
  pending: "No pending requests.",
  approved: "No approved requests.",
  denied: "No denied requests.",
  all: "No extension requests yet."
};

/** The list card while nothing is cached: the real column header and four row placeholders. */
export function RequestListSkeleton() {
  return (
    <LoadingRegion label="Loading extension requests" className={CARD}>
      <RequestListHeader />
      <div aria-hidden className="p-1.5 @4xl:pt-0">
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="flex min-h-14 items-center gap-4 px-3 py-2.5">
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className={index % 2 ? "h-3.5 w-1/3" : "h-3.5 w-1/2"} />
              <Skeleton className="h-3 w-1/4" />
            </div>
            <Skeleton className="h-5 w-20 shrink-0" />
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}

/** A first load that failed: say so in place (no misleading empty list) and offer a retry. */
export function RequestListError({ message, retrying, onRetry }: { message: string; retrying: boolean; onRetry: () => void }) {
  return (
    <Alert
      tone="danger"
      title="Couldn't load extension requests."
      action={
        <Button type="button" variant="outline" size="sm" onClick={onRetry} disabled={retrying}>
          {retrying ? <Spinner /> : <RotateCw aria-hidden />}
          Try again
        </Button>
      }
    >
      {message}
    </Alert>
  );
}

type RowProps = {
  openId: string | null;
  isNew: (view: RequestView) => boolean;
  onToggle: (id: string) => void;
  registerButton: (id: string, element: HTMLButtonElement | null) => void;
  actions: RequestActions;
};

/** A leaving row is on its way out: J/K and focus moves must not find it. */
function registerNothing() {}

function Rows({ rows, openId, isNew, onToggle, registerButton, actions }: RowProps & { rows: ListRow[] }) {
  return rows.map(({ view, phase }) => (
    <li key={view.entry.id}>
      <Reveal open={phase === "in"} className="pb-0.5">
        <RequestRow
          view={view}
          open={openId === view.entry.id}
          isNew={isNew(view)}
          onToggle={() => onToggle(view.entry.id)}
          registerButton={phase === "leaving" ? registerNothing : registerButton}
          actions={actions}
        />
      </Reveal>
    </li>
  ));
}

/**
 * Denied requests in All: a closed "Denied N" row at the bottom that opens them in place. Its
 * chevron sits in the rows' chevron column and turns the same way (down, up when open).
 */
function DeniedFold({ rows, open, onToggle, rowProps }: {
  rows: ListRow[];
  open: boolean;
  onToggle: () => void;
  rowProps: RowProps;
}) {
  const listId = useId();
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={onToggle}
        className={cn(
          LIST_LABEL,
          "flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-left transition-colors hover:bg-well hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        )}
      >
        Denied
        <span>{rows.filter((row) => row.phase !== "leaving").length || rows.length}</span>
        <ChevronDown aria-hidden className={cn("ml-auto h-4 w-4 shrink-0 transition-transform duration-[420ms] ease-spring", open && "rotate-180")} />
      </button>
      <Reveal id={listId} open={open}>
        <ul aria-label="Denied extension requests" className="pt-0.5">
          <Rows rows={rows} {...rowProps} />
        </ul>
      </Reveal>
    </>
  );
}

export function RequestList({
  total,
  matchingCount,
  shown,
  denied,
  deniedOpen,
  onToggleDenied,
  filter,
  pickCount,
  emptyDescription,
  onShowAll,
  ...rowProps
}: RowProps & {
  /** Every request the viewer can see, before filtering. */
  total: number;
  /** Rows the filter matches, folded or not. */
  matchingCount: number;
  /** Rows above the Denied fold. */
  shown: RequestView[];
  /** Denied rows folded under All. */
  denied: RequestView[];
  deniedOpen: boolean;
  onToggleDenied: () => void;
  filter: FilterValue;
  /** Goes up each time the viewer picks a filter; the new list then shows at once. */
  pickCount: number;
  emptyDescription: string;
  onShowAll: () => void;
}) {
  const listRef = useCascade<HTMLUListElement>("requests");
  const rows = useMovingRows(shown, pickCount);
  const deniedRows = useMovingRows(denied, pickCount);
  if (total === 0) {
    return (
      <div className={CARD}>
        <EmptyState icon={Hourglass} title="No extension requests yet" description={emptyDescription} />
      </div>
    );
  }
  const labelled = shown.length > 0 || deniedOpen;
  return (
    <div className={CARD}>
      <Reveal open={matchingCount > 0}>
        {labelled ? <RequestListHeader /> : null}
        <ul ref={listRef} aria-label="Extension requests" className={cn("p-1.5 pb-1", labelled && "@4xl:pt-0")}>
          <Rows rows={rows} {...rowProps} />
          <li key={`denied-${pickCount}`}>
            <Reveal open={denied.length > 0} className="pb-0.5">
              {deniedRows.length > 0 ? (
                <DeniedFold rows={deniedRows} open={deniedOpen} onToggle={onToggleDenied} rowProps={rowProps} />
              ) : null}
            </Reveal>
          </li>
        </ul>
      </Reveal>
      {/* Unfolds as the last row leaves; keyed, so picking an empty filter shows it at once. */}
      <Reveal key={pickCount} open={matchingCount === 0}>
        <EmptyState
          size="inline"
          title={FILTER_EMPTY[filter]}
          action={
            <Button type="button" variant="link" size="sm" onClick={onShowAll}>
              Show all
            </Button>
          }
        />
      </Reveal>
    </div>
  );
}
