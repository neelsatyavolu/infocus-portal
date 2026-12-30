import type { ReactNode } from "react";
import Link from "next/link";
import { Clapperboard, MonitorPlay } from "lucide-react";
import { teleprompterAppOrigin } from "@/src/lib/hosts";
import { buttonVariants } from "@/components/ui/button";

export function HomeHero({
  now, firstName, children, actions
}: {
  now: Date;
  firstName: string | null;
  children: ReactNode;
  actions: ReactNode;
}) {
  const timeZone = "America/Los_Angeles";
  const hour = Number(now.toLocaleTimeString("en-US", { hour: "numeric", hourCycle: "h23", timeZone }));
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  return (
    <header className="flex min-w-0 flex-wrap items-end gap-x-8 gap-y-5">
      <div className="min-w-0 flex-1 basis-80">
        <h1 className="break-words text-[28px] font-semibold leading-tight tracking-[-0.02em] md:text-[32px]">
          {greeting}{firstName ? `, ${firstName}` : ""}
        </h1>
        <div className="mt-1.5 break-words text-[15px] leading-normal text-subtle">
          <p className="text-muted-foreground">
            {now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone })}
          </p>
          {children}
        </div>
      </div>
      <div className="flex flex-wrap gap-2 max-sm:w-full max-sm:[&>a]:flex-1">{actions}</div>
    </header>
  );
}

export const heroOutline = buttonVariants({ variant: "outline" });

export function ShowLinks() {
  return (
    <>
      <a href={teleprompterAppOrigin()} className={heroOutline}><MonitorPlay aria-hidden />Teleprompter</a>
      <Link href="/show-roles" className={buttonVariants()}><Clapperboard aria-hidden />Open The Show</Link>
    </>
  );
}
