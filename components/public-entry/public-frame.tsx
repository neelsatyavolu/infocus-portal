import Link from "next/link";
import type { ReactNode } from "react";
import { BrandWordmark } from "@/components/brand-wordmark";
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
      <header className="pt-[env(safe-area-inset-top)]">
        <div className={cn(
          "mx-auto flex h-14 items-center justify-between gap-4 px-5 md:h-16 md:px-6",
          width === "narrow" && "max-w-[80rem]",
          width === "reading" && "max-w-[52rem]",
          width === "wide" && "max-w-[72rem]"
        )}>
          <Link href="/" aria-label="InFocus Portal home" className="inline-flex min-h-10 shrink-0 items-center">
            <BrandWordmark priority className="h-control w-[128px] object-cover" />
          </Link>
          {aside ? <div className="min-w-0 truncate text-[13px] text-muted-foreground">{aside}</div> : null}
        </div>
      </header>
      <main className={cn(
        "mx-auto w-full px-5 pb-12 pt-6 md:px-6",
        width === "narrow" && "max-w-[27.5rem] space-y-6 pt-8 md:px-0 md:pt-[12vh]",
        width === "reading" && "max-w-[52rem] space-y-6",
        width === "wide" && "max-w-[72rem] space-y-6"
      )}>
        {width === "narrow" ? (
          <>
            <div className="min-w-0 space-y-1.5">{intro}</div>
            <div className="min-w-0 space-y-4">{children}</div>
          </>
        ) : children}
      </main>
    </div>
  );
}

export function EntryHeading({ eyebrow, title, description, status }: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  status?: ReactNode;
}) {
  return (
    <>
      {eyebrow ? <p className="text-[13px] font-medium text-muted-foreground">{eyebrow}</p> : null}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <h1 className="text-balance text-[28px] font-semibold leading-tight tracking-[-0.02em]">{title}</h1>
        {status}
      </div>
      {description && <p className="text-[15px] leading-normal text-subtle">{description}</p>}
    </>
  );
}
