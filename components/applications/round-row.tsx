import type { ReactNode } from "react";

/**
 * One round as a compact card row: title with status tags, then the positions and dates on muted lines,
 * and the action vertically centred on the right. Sized to its content (no empty card body).
 */
export function RoundRow({
  eyebrow,
  title,
  status,
  meta,
  action
}: {
  eyebrow: ReactNode;
  title: ReactNode;
  status?: ReactNode;
  meta?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 rounded-xl bg-card px-4 py-4 md:px-6 md:py-5">
      <div className="min-w-0 space-y-1">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <h2 className="min-w-0 text-[17px] font-semibold leading-snug">{title}</h2>
          {status}
        </div>
        <p className="text-sm text-subtle">{eyebrow}</p>
        {meta ? <p className="text-[13px] text-muted-foreground">{meta}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </section>
  );
}
