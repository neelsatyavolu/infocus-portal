import { ExternalLink } from "@/components/announcements/external-link";
import { InlineNote } from "@/components/kit/alert";
import { Panel } from "@/components/kit/panel";
import { cn } from "@/src/lib/utils";

const ANNOUNCER_SLOTS = [0, 1] as const;

/** Who reads this PA, from the Master Calendar: the rail beside the editor (xl and up only). */
export function OnTheMicPanel({ announcers, className }: { announcers: string[]; className?: string }) {
  return (
    <Panel id="pa-mic" title="On the mic" titleAs="h2" className={className}>
      <ol className="space-y-3">
        {ANNOUNCER_SLOTS.map((index) => (
          <li key={index}>
            <p className="text-[13px] text-muted-foreground">Announcer {index + 1}</p>
            <p className={cn("text-[15px]", announcers[index] ? "font-medium text-foreground" : "text-muted-foreground")}>
              {announcers[index] || "Not assigned yet"}
            </p>
          </li>
        ))}
      </ol>
      {/* A new tab, so unsaved script edits stay open here. */}
      <ExternalLink variant="link" href="/master-calendar" className="mt-3">
        Master Calendar
      </ExternalLink>
    </Panel>
  );
}

const AUTOFILL_TEXT =
  "Gemini formats the announcements for this PA date. Check the wording before reading. Auto-fill keeps your saved edits.";

/** Where the script's announcements come from: the rail's second panel (xl and up only). */
export function AnnouncementsToReadPanel({ className }: { className?: string }) {
  return (
    <Panel id="pa-sources" title="Announcements to read" titleAs="h2" className={className}>
      <p className="text-[13px] leading-snug text-muted-foreground">{AUTOFILL_TEXT}</p>
      {/* A new tab, so unsaved script edits stay open here. */}
      <ExternalLink variant="link" href="/announcements/submitted" className="mt-3">
        Open Submitted
      </ExternalLink>
    </Panel>
  );
}

/** The same words as a quiet note under the editor below xl, where there is no rail. */
export function AnnouncementsToReadNote({ className }: { className?: string }) {
  return (
    <InlineNote className={className}>
      {AUTOFILL_TEXT}{" "}
      {/* A new tab, so unsaved script edits stay open here. */}
      <ExternalLink href="/announcements/submitted">Open Submitted</ExternalLink>
    </InlineNote>
  );
}

/**
 * The same two names as one line for the page header below xl, where there is no rail, ending with
 * the Master Calendar link (a new tab, so unsaved edits stay open).
 */
export function OnTheMicLine({ announcers, className }: { announcers: string[]; className?: string }) {
  return (
    <p className={cn("min-w-0", className)}>
      On the mic:{" "}
      {ANNOUNCER_SLOTS.map((index) => (
        <span key={index}>
          {index > 0 ? (
            <>
              <span aria-hidden className="px-1.5 text-muted-foreground">·</span>
              <span className="sr-only">and </span>
            </>
          ) : null}
          {announcers[index] ? (
            <span className="font-medium text-foreground">{announcers[index]}</span>
          ) : (
            <span className="text-muted-foreground">Announcer {index + 1} not assigned yet</span>
          )}
        </span>
      ))}
      <ExternalLink href="/master-calendar" className="mt-1 flex w-fit">Master Calendar</ExternalLink>
    </p>
  );
}
