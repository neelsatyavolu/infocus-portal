import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { CampusArt } from "@/components/campus-art";
import { AboutPortalText } from "@/components/about-portal";
import { buttonVariants } from "@/components/ui/button";
import { homeApps, homeEquipmentHref } from "@/components/public-marketing/home-content";
import { Chapter } from "@/components/public-marketing/home-parts";
import { INLINE_LINK_CLASS } from "@/components/public-marketing/shared";
import { cn } from "@/src/lib/utils";

export function HomeHero() {
  return (
    <section aria-labelledby="home-title" className="space-y-8 pt-4 md:space-y-10 md:pt-8">
      <div className="mx-auto max-w-[48rem] space-y-5 text-center">
        <h1 id="home-title" className="text-balance text-4xl font-semibold leading-[1.05] tracking-[-0.02em] md:text-[60px]">
          This is where we make InFocus
        </h1>
        <p className="mx-auto max-w-[60ch] text-balance text-base leading-relaxed text-subtle md:text-[17px]">
          InFocus is Palo Alto High School&apos;s student-run broadcast. The Portal is the website we use to run it, so
          pitches, footage, edits, scripts and grades are all in one place. You can watch the show at{" "}
          <a href="https://infocusnews.tv" className={INLINE_LINK_CLASS}>infocusnews.tv</a>.
        </p>
        <div className="flex flex-wrap justify-center gap-2 pt-1">
          <Link href="/dashboard" prefetch={false} className={buttonVariants({ size: "lg" })}>
            Open InFocus Portal <ArrowRight aria-hidden />
          </Link>
          <a href={homeEquipmentHref()} className={buttonVariants({ variant: "outline", size: "lg" })}>
            Equipment
          </a>
          <Link href="/master-calendar" prefetch={false} className={buttonVariants({ variant: "outline", size: "lg" })}>
            Master Calendar
          </Link>
        </div>
      </div>
      <div className="overflow-hidden rounded-2xl bg-[#1a1d1a]">
        <CampusArt />
      </div>
    </section>
  );
}

export function AppsSection() {
  return (
    <Chapter id="apps" title="Get the apps" intro="The Portal works in any browser, and there are apps if you'd rather have one.">
      <ul className="grid gap-4 md:grid-cols-3">
        {homeApps.map((app) => (
          <li key={app.title} className="home-reveal flex flex-col items-center gap-4 rounded-2xl bg-card p-6 text-center">
            <div className="flex-1 space-y-1.5">
              <h3 className="text-lg font-semibold tracking-[-0.01em]">{app.title}</h3>
              <p className="text-balance text-[15px] leading-relaxed text-subtle">{app.description}</p>
            </div>
            {app.released ? (
              <a href={app.href} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline" })}>
                {app.action}
                <ArrowUpRight aria-hidden />
                <span className="sr-only"> for {app.title} (opens in a new tab)</span>
              </a>
            ) : (
              <span className="text-sm text-muted-foreground">Coming soon</span>
            )}
          </li>
        ))}
      </ul>
    </Chapter>
  );
}

/** Who built the Portal, that it is open source, and how to contribute. Last on the home page. */
export function AboutSection() {
  return (
    <Chapter id="about" title="About" intro="Who made this, and how it works.">
      <div
        className={cn(
          "home-reveal grid gap-x-10 gap-y-6 rounded-2xl bg-card p-6 text-center text-[15px] leading-relaxed text-subtle md:grid-cols-2 md:p-10",
          "[&>p]:text-balance"
        )}
      >
        <AboutPortalText linkClassName={INLINE_LINK_CLASS} />
      </div>
      <p className="text-balance text-center text-[13px] text-muted-foreground">The names and stories in the pictures above are made up.</p>
    </Chapter>
  );
}
