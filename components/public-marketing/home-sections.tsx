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
const ROW = "flex min-h-14 items-center justify-between gap-4 rounded-md px-3 py-2.5";
const ROW_LINK = cn(
  ROW,
  "transition-colors hover:bg-well focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
);

export function HomeHero() {
  return (
    <section aria-labelledby="home-title" className="space-y-8 pt-6 md:space-y-10 md:pt-12">
      <div className="space-y-5">
        <h1 id="home-title" className="max-w-[20ch] text-balance text-4xl font-semibold leading-[1.05] tracking-[-0.02em] md:text-[56px]">
          Student journalism at Palo Alto High School
        </h1>
        <p className="max-w-[60ch] text-base leading-relaxed text-subtle md:text-[17px]">
          InFocus is Paly’s student-run broadcast publication. Reporters and producers use the Portal to plan stories,
          review cuts and run the show. Watch our work at{" "}
          <a href="https://infocusnews.tv" className={INLINE_LINK_CLASS}>infocusnews.tv</a>.
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          <Link href="/dashboard" prefetch={false} className={buttonVariants({ size: "lg" })}>
            Open InFocus Portal <ArrowRight aria-hidden />
          </Link>
          <a href={homeEquipmentHref()} className={buttonVariants({ variant: "outline", size: "lg" })}>
            Equipment
          </a>
        </div>
      </div>
      <div className="overflow-hidden rounded-2xl bg-[#1a1d1a]">
        <CampusArt />
      </div>
    </section>
  );
}

/**
 * One section of the page: the heading, then its content. From lg the heading
 * sits in a narrow left column so the lists get the width.
 */
function HomeSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={cn("grid gap-3 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-10", ANCHOR_OFFSET)}
    >
      <h2 id={`${id}-title`} className="text-xl font-semibold leading-tight tracking-[-0.01em]">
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
        <h2 className="mb-3 text-xl font-semibold tracking-[-0.01em]">Quick links</h2>
        <ul className="rounded-xl bg-card p-2">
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
        <h2 className="mb-3 text-xl font-semibold tracking-[-0.01em]">Get the apps</h2>
        <ul className="rounded-xl bg-card p-2">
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
          <div key={pillar.title} className="grid gap-1 py-4 first:pt-1 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-4">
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
      <div className="flex max-w-[44rem] flex-col gap-3 text-[15px] leading-relaxed text-subtle">
        <AboutPortalText linkClassName={INLINE_LINK_CLASS} />
      </div>
    </HomeSection>
  );
}
