import type { ReactNode } from "react";
import { CampusArt } from "@/components/campus-art";
import Link from "next/link";
import { Clapperboard, MonitorPlay, Radio } from "lucide-react";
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
    <section className="relative isolate overflow-hidden border-b-4 border-brand-fill bg-[#1a1d1a] text-soft-white md:flex md:min-h-60 md:items-center xl:min-h-65">
      <div className="relative z-10 px-5 pt-6 md:w-[49%] xl:w-[46%] md:py-8 md:pl-8 md:pr-2 lg:pl-10">
        <p className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.15em] text-[#2bb36e]">
          <Radio className="size-[18px]" aria-hidden />
          {now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone })}
        </p>
        <h1 className="mt-3 break-words text-[28px] font-semibold leading-[1.1] tracking-tight md:text-4xl">
          {greeting}{firstName ? `, ${firstName}` : ""}.
        </h1>
        <div className="mt-2 break-words text-[15px] text-[var(--mist)] lg:text-base">{children}</div>
        <div className="mt-6 flex flex-wrap gap-2 [&>a]:h-10 [&>a]:px-3 [&>a]:focus-visible:ring-[#2bb36e] lg:[&>a]:px-4">
          {actions}
        </div>
      </div>
      <CampusArt className="mt-2 md:absolute md:bottom-0 md:right-0 md:mt-0 md:w-[55%] xl:w-[60%]" />
    </section>
  );
}

export const heroOutline = buttonVariants({ variant: "outline", className: "border-[#505851] hover:bg-[#252925] hover:text-soft-white" });

export function ShowLinks() {
  return (
    <>
      <Link href="/show-roles" className={buttonVariants()}><Clapperboard aria-hidden />Open The Show</Link>
      <a href={teleprompterAppOrigin()} className={heroOutline}><MonitorPlay aria-hidden />Teleprompter</a>
    </>
  );
}
