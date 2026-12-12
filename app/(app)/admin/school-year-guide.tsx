"use client";

import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useRememberedState } from "@/components/kit/remembered-state";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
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
      if (top < 96) {
        const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        sectionRef.current?.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
      }
    });
  }

  return (
    <section
      ref={sectionRef}
      id={step.anchors[0]}
      aria-labelledby={TITLE_ID}
      className="@container min-w-0 scroll-mt-24 space-y-6"
    >
      <header className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[11px] font-medium uppercase tracking-[0.11em] text-brand-green">
            Step {active + 1} of {SCHOOL_YEAR_STEP_COUNT} · {step.chapter}
          </p>
          <NativeSelect
            aria-label="School year setup steps"
            wrapperClassName="w-full sm:w-72"
            className="h-10 bg-card"
            value={active}
            onChange={(event) => open(Number(event.target.value))}
          >
            {CHAPTERS.map(({ chapter, steps }) => (
              <optgroup key={chapter} label={chapter}>
                {steps.map((index) => (
                  <option key={index} value={index}>{index + 1}. {SCHOOL_YEAR_STEPS[index].title}</option>
                ))}
              </optgroup>
            ))}
          </NativeSelect>
        </div>
        <h2 id={TITLE_ID} ref={titleRef} tabIndex={-1} className="text-2xl font-semibold tracking-tight focus:outline-none">
          {step.title}
        </h2>
        <p className="max-w-2xl text-sm text-muted-foreground">{step.intro}</p>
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
          <Button type="button" variant="outline" className="h-auto min-h-10 max-w-full whitespace-normal" onClick={() => open(active + 1)}>
            Next · {next.title}
            <ArrowRight aria-hidden="true" />
          </Button>
        ) : (
          <p className="text-sm text-muted-foreground">That&apos;s every step. Open any step on the list to change it.</p>
        )}
      </footer>
    </section>
  );
}
