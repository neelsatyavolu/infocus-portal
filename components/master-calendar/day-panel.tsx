"use client";

import { Fragment, useEffect, useRef, type ReactNode, type RefObject } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, PanelRightClose, X } from "lucide-react";
import { Alert } from "@/components/kit/alert";
import { AnchorSlotRequest } from "@/components/master-calendar/anchor-slot-request";
import { IconButton } from "@/components/kit/icon-button";
import { DAY_PANEL_ID, formatLongDate, type DayFailure, type DayModel } from "@/components/master-calendar/calendar-model";
import { dayTags } from "@/components/master-calendar/day-cell";
import DayEditSections, { type DayEditActions } from "@/components/master-calendar/day-edit-sections";
import { DayReadSections } from "@/components/master-calendar/day-sections";
import { Button } from "@/components/ui/button";
import { cn } from "@/src/lib/utils";

const TITLE_ID = "master-calendar-day-title";
const HEADER_H = "var(--app-header-h, 3.5rem)";
/** The phone tab bar plus the home indicator below it (the bar pads itself by the safe area). */
const TABBAR_H = "calc(var(--phone-tabbar-h, 0px) + env(safe-area-inset-bottom, 0px))";

const NAV_BUTTON = "pointer-coarse:h-11 pointer-coarse:w-11";

/** Only the body is keyed by day so Previous and Next keep focus while stepping. */
export function DayPanel({
  day,
  pinned,
  standalone,
  canEdit,
  saving,
  failure,
  busy,
  wipingAnchors,
  members,
  managerPool,
  hasPrevious,
  hasNext,
  onPrevious,
  onNext,
  onDismiss,
  onDismissFailure,
  actions
}: {
  day: DayModel;
  /** Docked beside the board (it can be hidden); otherwise it was opened for a day (it can be closed). */
  pinned: boolean;
  standalone: boolean;
  canEdit: boolean;
  saving: boolean;
  failure: DayFailure | null;
  busy: boolean;
  wipingAnchors: boolean;
  members: string[];
  managerPool: string[];
  hasPrevious: boolean;
  hasNext: boolean;
  onPrevious: () => void;
  onNext: () => void;
  onDismiss: () => void;
  onDismissFailure: () => void;
  actions: DayEditActions;
}) {
  const Heading = standalone ? "h1" : "h2";
  const tags = dayTags(day, { saving, failed: failure?.kind === "save" }, { panel: true });

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="space-y-2 p-4 pb-2 md:p-5 md:pb-2">
        {standalone ? (
          <Button type="button" variant="ghost" className="-ml-3 px-3" onClick={onDismiss}>
            <ArrowLeft aria-hidden /> Back to month
          </Button>
        ) : null}
        <div className="flex items-center justify-between gap-3">
          <Heading id={TITLE_ID} className={standalone ? "display-md" : "display-sm"}>
            {formatLongDate(day.dateKey)}
          </Heading>
          <div className="-mr-1 flex shrink-0 items-center gap-1">
            <IconButton label="Previous day (K)" icon={ChevronLeft} size="sm" onClick={onPrevious} disabled={!hasPrevious} className={NAV_BUTTON} />
            <IconButton label="Next day (J)" icon={ChevronRight} size="sm" onClick={onNext} disabled={!hasNext} className={NAV_BUTTON} />
            {!standalone ? (
              <IconButton
                label={pinned ? "Hide day panel" : "Close"}
                icon={pinned ? PanelRightClose : X}
                size="sm"
                onClick={onDismiss}
                className={NAV_BUTTON}
              />
            ) : null}
          </div>
        </div>
        {tags.length > 0 ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {tags.map((tag) => (
              <Fragment key={tag.key}>{tag.node}</Fragment>
            ))}
          </div>
        ) : null}
      </header>
      <div key={day.dateKey} className={cn("min-h-0 flex-1 space-y-5 p-4 md:p-5 md:pt-3", !standalone && "overflow-y-auto overscroll-contain")}>
        {failure ? (
          <Alert tone="danger" compact onDismiss={onDismissFailure} title={failure.kind === "save" ? "Couldn't save" : "Couldn't randomize"}>
            {failure.message}
          </Alert>
        ) : null}
        {canEdit ? (
          <DayEditSections
            day={day}
            busy={busy}
            wipingAnchors={wipingAnchors}
            members={members}
            managerPool={managerPool}
            actions={actions}
          />
        ) : (
          <DayReadSections day={day} />
        )}
        {day.kind === "SHOW" ? <AnchorSlotRequest showDate={day.dateKey} /> : null}
      </div>
    </div>
  );
}

/** Moves focus into a panel that opened for a day (a docked panel never takes focus by itself). */
function useFocusOnOpen(ref: RefObject<HTMLElement | null>, enabled = true) {
  const enabledRef = useRef(enabled);
  useEffect(() => {
    if (enabledRef.current) ref.current?.focus({ preventScroll: true });
  }, [ref]);
}

/** Inline on small screens, sticky beside the month when both fit. */
export function DayWorkspace({
  standalone,
  children,
  focusOnOpen
}: {
  standalone: boolean;
  children: ReactNode;
  focusOnOpen: boolean;
}) {
  const ref = useRef<HTMLElement | null>(null);
  useFocusOnOpen(ref, focusOnOpen);
  return (
    <section
      ref={ref}
      id={DAY_PANEL_ID}
      tabIndex={-1}
      aria-labelledby={TITLE_ID}
      className={cn("flex min-w-0 flex-col rounded-xl bg-card outline-none", focusOnOpen && "route-enter", !standalone && "sticky overflow-hidden")}
      style={{
        top: `calc(${HEADER_H} + 1rem)`,
        scrollMarginTop: `calc(${HEADER_H} + 1rem)`,
        maxHeight: standalone ? undefined : `calc(100dvh - ${HEADER_H} - ${TABBAR_H} - 2rem)`
      }}
    >
      {children}
    </section>
  );
}
