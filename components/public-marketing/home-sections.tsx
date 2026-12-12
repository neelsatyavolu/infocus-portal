import Link from "next/link";
import type { Route } from "next";
import type { ReactNode } from "react";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { CampusArt } from "@/components/campus-art";
import { AboutPortalText } from "@/components/about-portal";
import { buttonVariants } from "@/components/ui/button";
import {
  homeApps,
  homeEquipmentHref,
  homePillars,
  homeQuickLinks
} from "@/components/public-marketing/home-content";
import { ANCHOR_OFFSET, INLINE_LINK_CLASS } from "@/components/public-marketing/shared";
import { cn } from "@/src/lib/utils";

const NEW_TAB = <span className="sr-only"> (opens in a new tab)</span>;
/** One row recipe for every list on the page: label on the left, hint under it, action on the right. */
const ROW = "flex min-h-14 items-center justify-between gap-4 py-3";
const ROW_LINK = cn(
  ROW,
  "-mx-2 rounded-md px-2 transition-colors hover:bg-[var(--ink-3)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
);

export function HomeHero() {
  return (
    <section aria-labelledby="home-title" className="relative isolate overflow-hidden border-b-4 border-brand-fill bg-[#1a1d1a] text-soft-white">
      <div className="relative z-10 space-y-5 p-6 md:p-10 lg:w-[54%] lg:pr-0">
        <h1 id="home-title" className="display-xl max-w-[18ch] text-balance text-soft-white!">
          Student journalism at Palo Alto High School.
        </h1>
        <p className="max-w-[52ch] leading-relaxed text-[var(--mist)]">
          InFocus is Paly’s student-run broadcast publication. Reporters and producers use the Portal to plan stories,
          review cuts and run the show. Watch our work at{" "}
          <a href="https://infocusnews.tv" className="font-medium text-soft-white underline underline-offset-4">infocusnews.tv</a>.
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <Link href="/dashboard" prefetch={false} className={cn(buttonVariants(), "h-10")}>
            Open InFocus Portal <ArrowRight aria-hidden />
          </Link>
          <a href={homeEquipmentHref()} className={cn(buttonVariants({ variant: "outline" }), "h-10 hover:bg-[#252925] hover:text-soft-white")}>
            Equipment
          </a>
        </div>
      </div>
      <CampusArt className="ml-auto max-w-2xl lg:absolute lg:bottom-0 lg:right-0 lg:w-[52%] lg:max-w-none" />
    </section>
  );
}

/**
 * One section of the page: a hairline above, the heading, then its content. From lg the heading
 * sits in a narrow left column so the lists get the width.
 */
function HomeSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={cn("grid gap-3 border-t border-border pt-6 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-10", ANCHOR_OFFSET)}
    >
      <h2 id={`${id}-title`} className="text-2xl font-semibold leading-tight tracking-tight">
        {title}
      </h2>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

function RowText({ label, hint }: { label: string; hint: string }) {
  return (
    <span className="min-w-0">
      <span className="block text-sm font-medium text-foreground">{label}</span>
      <span className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">{hint}</span>
    </span>
  );
}

/** Master Calendar, announcement submission, then the apps: every way in besides the hero buttons. */
export function GetAroundSection() {
  return (
    <section id="apps" className={cn("grid gap-8 lg:grid-cols-2", ANCHOR_OFFSET)}>
      <div className="min-w-0">
        <h2 className="mb-4 text-2xl font-semibold tracking-tight">Quick links</h2>
        <ul className="divide-y divide-border border border-border bg-card px-5">
          {homeQuickLinks.map((link) => (
            <li key={link.key}>
              <Link href={link.href as Route} prefetch={link.prefetch} className={ROW_LINK}>
                <RowText label={link.label} hint={link.hint} />
                <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <div className="min-w-0">
        <h2 className="mb-4 text-2xl font-semibold tracking-tight">Get the apps</h2>
        <ul className="divide-y divide-border border border-border bg-card px-5">
          {homeApps.map((app) =>
            app.released ? (
              <li key={app.title}>
                <a href={app.href} target="_blank" rel="noopener noreferrer" className={ROW_LINK}>
                  <RowText label={app.title} hint={app.description} />
                  <span className="flex shrink-0 items-center gap-1 text-[13px] font-medium text-foreground">
                    {app.action}
                    <ArrowUpRight className="h-4 w-4" aria-hidden />
                  </span>
                  {NEW_TAB}
                </a>
              </li>
            ) : (
              <li key={app.title} className={ROW}>
                <RowText label={app.title} hint={app.description} />
                <span className="shrink-0 text-[13px] text-muted-foreground">Coming soon</span>
              </li>
            )
          )}
        </ul>
      </div>
    </section>
  );
}

/** What the Portal does, one line per area. */
export function NewsroomSection() {
  return (
    <HomeSection id="features" title="Inside the newsroom">
      <dl className="divide-y divide-border">
        {homePillars.map((pillar) => (
          <div key={pillar.title} className="grid gap-1 py-3 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-4">
            <dt className="text-sm font-medium text-foreground">{pillar.title}</dt>
            <dd className="text-sm leading-relaxed text-muted-foreground">{pillar.description}</dd>
          </div>
        ))}
      </dl>
    </HomeSection>
  );
}

/** Who built the Portal, that it is open source, and how to contribute. Last on the home page. */
export function AboutSection() {
  return (
    <HomeSection id="about" title="About">
      <div className="flex max-w-[44rem] flex-col gap-3 py-3 text-sm leading-relaxed text-[var(--ink-text)]">
        <AboutPortalText linkClassName={INLINE_LINK_CLASS} />
      </div>
    </HomeSection>
  );
}
