"use client";

import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useRememberedState } from "@/components/kit/remembered-state";
import { Button } from "@/components/ui/button";
import { cn } from "@/src/lib/utils";
import { SchoolYearStepBody, type SchoolYearStepProps } from "./school-year-step-body";
import {
  SCHOOL_YEAR_STEPS,
  SCHOOL_YEAR_STEP_COUNT,
  clampStepIndex,
  schoolYearChapters,
  stepIndexForSection
} from "./school-year-steps";

const STEP_STORAGE_KEY = "admin:school-year:step:v1";
const CHAPTERS = schoolYearChapters();
const TITLE_ID = "school-year-step-title";

function isStepNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export type ScrollTarget = { id: string; nonce: number };

/**
 * Admin → School year, guided: one step of one to three boxes at a time, each with a short
 * explanation, Back and Next, and a step list to jump anywhere. The step is remembered in this
 * browser, so setup can be done over several visits. A section link (#configuration, #class-rules)
 * opens the step that holds it.
 */
export function SchoolYearGuide({ scrollTarget, ...props }: SchoolYearStepProps & { scrollTarget: ScrollTarget | null }) {
  const [rememberedStep, setRememberedStep] = useRememberedState(STEP_STORAGE_KEY, 0, isStepNumber);
  // The section link a pick here has replaced; a newer link opens its own step until the next pick.
  const [handledNonce, setHandledNonce] = useState<number | null>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);

  const linkedStep = scrollTarget && scrollTarget.nonce !== handledNonce ? stepIndexForSection(scrollTarget.id) : null;
  const active = linkedStep ?? clampStepIndex(rememberedStep);
  const step = SCHOOL_YEAR_STEPS[active];
  const previous = active > 0 ? SCHOOL_YEAR_STEPS[active - 1] : null;
  const next = active < SCHOOL_YEAR_STEP_COUNT - 1 ? SCHOOL_YEAR_STEPS[active + 1] : null;

  function open(index: number) {
    setRememberedStep(clampStepIndex(index));
    setHandledNonce(scrollTarget?.nonce ?? null);
    window.requestAnimationFrame(() => {
      titleRef.current?.focus({ preventScroll: true });
      const top = sectionRef.current?.getBoundingClientRect().top ?? 0;
      if (top < 0) {
        const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        sectionRef.current?.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
      }
    });
  }

  return (
    <div className="lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-8">
      <nav
        aria-label="School year setup steps"
        className="mb-6 overflow-x-auto border-b border-border [scrollbar-width:none] lg:sticky lg:top-24 lg:mb-0 lg:self-start lg:overflow-visible lg:border-b-0 [&::-webkit-scrollbar]:hidden"
      >
        <ol className="flex gap-1 pb-2 lg:block lg:space-y-4 lg:pb-0">
          {CHAPTERS.map(({ chapter, steps }) => (
            <li key={chapter} className="contents lg:block">
              <p className="mb-1 hidden text-[11px] font-medium uppercase leading-tight tracking-[0.11em] text-muted-foreground lg:block">
                {chapter}
              </p>
              <ol className="contents lg:block lg:space-y-0.5">
                {steps.map((index) => {
                  const current = index === active;
                  return (
                    <li key={SCHOOL_YEAR_STEPS[index].key} className="shrink-0">
                      <button
                        type="button"
                        aria-current={current ? "step" : undefined}
                        onClick={() => open(index)}
                        className={cn(
                          "flex w-full items-center gap-2.5 whitespace-nowrap rounded-md px-2.5 py-1.5 text-left text-sm transition-colors max-sm:min-h-10 lg:whitespace-normal",
                          current
                            ? "bg-muted font-medium text-foreground"
                            : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className={cn(
                            "w-5 shrink-0 font-mono text-xs tabular-nums",
                            current ? "text-foreground" : "text-muted-foreground"
                          )}
                        >
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <span className="min-w-0">{SCHOOL_YEAR_STEPS[index].title}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </li>
          ))}
        </ol>
      </nav>

      <section
        ref={sectionRef}
        id={step.anchors[0]}
        aria-labelledby={TITLE_ID}
        className="@container min-w-0 scroll-mt-24 space-y-4"
      >
        <header>
          <p className="font-mono text-[11px] uppercase leading-tight tracking-[0.11em] text-muted-foreground">
            Step {active + 1} of {SCHOOL_YEAR_STEP_COUNT} · {step.chapter}
          </p>
          <h2
            id={TITLE_ID}
            ref={titleRef}
            tabIndex={-1}
            className="mt-1.5 text-lg font-semibold tracking-[-0.01em] text-foreground focus:outline-none"
          >
            {step.title}
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{step.intro}</p>
        </header>

        <div className="space-y-4">
          <SchoolYearStepBody step={step.key} {...props} />
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
          {previous ? (
            <Button type="button" variant="ghost" className="max-sm:h-10" onClick={() => open(active - 1)}>
              <ArrowLeft aria-hidden="true" />
              Back
            </Button>
          ) : (
            <span />
          )}
          {next ? (
            <Button type="button" variant="outline" className="max-sm:h-10" onClick={() => open(active + 1)}>
              Next: {next.title}
              <ArrowRight aria-hidden="true" />
            </Button>
          ) : (
            <p className="text-sm text-muted-foreground">That&apos;s every step. Open any step on the list to change it.</p>
          )}
        </footer>
      </section>
    </div>
  );
}
