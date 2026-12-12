import Link from "next/link";
import type { ReactNode } from "react";
import { BrandWordmark } from "@/components/brand-wordmark";
import { CampusArt } from "@/components/campus-art";
import { cn } from "@/src/lib/utils";

type FrameProps = {
  aside?: ReactNode;
  children: ReactNode;
} & (
  | { width: "narrow"; intro: ReactNode }
  | { width: "reading" | "wide"; intro?: never }
);

/** Keep credentials and recovery actions together, even when a sign-in step changes. */
export function PublicFrame({ width, aside, intro, children }: FrameProps) {
  return (
    <div className="min-h-dvh bg-background">
      <header className="border-b border-border bg-card pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-14 max-w-[83rem] items-center justify-between gap-4 px-4 md:h-[72px] md:px-6">
          <Link href="/" aria-label="InFocus Portal home" className="inline-flex min-h-10 shrink-0 items-center">
            <BrandWordmark priority className="h-9 w-[128px] object-cover" />
          </Link>
          {aside ? <div className="min-w-0 truncate text-[13px] text-muted-foreground">{aside}</div> : null}
        </div>
      </header>
      <main className={cn(
        "mx-auto w-full px-4 pb-12 pt-6 md:px-6",
        width === "narrow" && "grid max-w-lg gap-5 md:pt-12 lg:max-w-[70rem] lg:grid-cols-[minmax(0,1fr)_27rem] lg:gap-8 lg:pt-[10vh]",
        width === "reading" && "max-w-[52rem] space-y-6",
        width === "wide" && "max-w-[72rem] space-y-6"
      )}>
        {width === "narrow" ? (
          <>
            <div className="flex min-w-0 flex-col justify-between border-b-4 border-brand-fill bg-[#1a1d1a] text-soft-white">
              <div className="space-y-3 p-5 lg:p-8 xl:p-10">{intro}</div>
              <CampusArt className="hidden lg:block" />
            </div>
            <div className="min-w-0 space-y-4 self-center">{children}</div>
          </>
        ) : children}
      </main>
    </div>
  );
}

export function EntryHeading({ eyebrow, title, description, status }: {
  eyebrow: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  status?: ReactNode;
}) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-[11px] font-medium uppercase tracking-[0.15em] text-[#2bb36e]">{eyebrow}</span>
        {status}
      </div>
      <h1 className="text-balance text-3xl font-semibold leading-tight tracking-tight lg:text-4xl">{title}</h1>
      {description && <p className="max-w-[48ch] text-[15px] leading-relaxed text-[var(--mist)]">{description}</p>}
    </>
  );
}
