import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeftRight, ChevronDown, ChevronLeft } from "lucide-react";
import { Skeleton } from "@/components/kit/skeleton";
import { BrandWordmark } from "@/components/brand-wordmark";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/src/lib/utils";
import type { LiveEventSummary } from "@/src/server/live-graphics";
import { eventContext, formatEventOption } from "./live-status";

/**
 * "Switch livestream": looks like a quiet button, but it is the native <select id="live-event">
 * laid over it, so phones keep their own picker. It never repeats the event (the title does).
 */
function SwitchLivestream({
  eventId,
  events,
  pastEvents,
  onChange
}: {
  eventId: string | null;
  events: LiveEventSummary[] | null;
  pastEvents: LiveEventSummary[];
  onChange: (eventId: string | null) => void;
}) {
  const disabled = events === null || (events.length === 0 && pastEvents.length === 0);
  return (
    <div
      className={cn(
        buttonVariants({ variant: "outline" }),
        "relative h-11 px-3 focus-within:ring-2 focus-within:ring-ring md:h-control",
        disabled && "pointer-events-none opacity-50"
      )}
    >
      <ArrowLeftRight aria-hidden />
      <span className="sm:hidden">Switch</span>
      <span className="hidden sm:inline">Switch livestream</span>
      <ChevronDown aria-hidden className="opacity-60" />
      <select
        id="live-event"
        aria-label="Switch livestream"
        value={eventId ?? ""}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value || null)}
        className="absolute inset-0 h-full w-full cursor-pointer appearance-none rounded-md text-base opacity-0 disabled:cursor-not-allowed [&>optgroup]:bg-popover [&>option]:bg-popover [&>option]:text-popover-foreground"
      >
        {events === null ? <option value="">Loading…</option> : null}
        {events?.length === 0 ? <option value="">No upcoming livestreams</option> : null}
        {events?.map((event) => (
          <option key={event.id} value={event.id}>
            {formatEventOption(event)}
          </option>
        ))}
        {pastEvents.length ? (
          <optgroup label="Past livestreams">
            {pastEvents.map((event) => (
              <option key={event.id} value={event.id}>
                {formatEventOption(event)}
              </option>
            ))}
          </optgroup>
        ) : null}
      </select>
    </div>
  );
}

/**
 * The /live header, compact so the scoring surface fits on a laptop screen: the wordmark with
 * Switch livestream and Back on one row, then the event with its status, and when and where.
 */
export function LiveHeader({
  event,
  loading,
  status,
  signedIn,
  eventId,
  events,
  pastEvents,
  onEventChange
}: {
  event: LiveEventSummary | null;
  loading: boolean;
  status?: ReactNode;
  signedIn: boolean;
  eventId: string | null;
  events: LiveEventSummary[] | null;
  pastEvents: LiveEventSummary[];
  onEventChange: (eventId: string | null) => void;
}) {
  const context = event ? eventContext(event) : "";
  return (
    <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-4 [grid-template-areas:'logo_actions'_'id_id']">
      <BrandWordmark className="h-control w-[128px] max-w-full object-cover [grid-area:logo]" priority />

      <div className="min-w-0 [grid-area:id]">
        <div className="flex min-h-8 flex-wrap items-center gap-x-4 gap-y-1">
          {loading ? (
            <>
              <h1 className="sr-only">Livestream dashboard</h1>
              <Skeleton className="h-6 w-64 max-w-full" />
            </>
          ) : (
            <h1 className="min-w-0 break-words text-xl font-semibold leading-8 md:text-2xl md:leading-8 text-foreground">{event?.title || "No livestream selected"}</h1>
          )}
          {status ? <div className="flex flex-wrap items-center gap-x-3 gap-y-1">{status}</div> : null}
        </div>
        {loading ? <Skeleton className="mt-2 h-4 w-48 max-w-full" /> : null}
        {context ? <p className="mt-1 min-w-0 break-words text-sm text-subtle">{context}</p> : null}
      </div>

      <div className="flex items-center gap-2 justify-self-end [grid-area:actions]">
        <SwitchLivestream eventId={eventId} events={events} pastEvents={pastEvents} onChange={onEventChange} />
        {signedIn ? (
          <Link
            href="/livestreams"
            aria-label="Back to Livestreams"
            className={cn(buttonVariants({ variant: "ghost" }), "h-11 w-11 px-0 md:h-control md:w-auto md:px-3")}
          >
            <ChevronLeft aria-hidden />
            <span className="hidden md:inline">Back to Livestreams</span>
          </Link>
        ) : null}
      </div>
    </header>
  );
}
