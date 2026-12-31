"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Send } from "lucide-react";
import { send } from "@/components/applications/api";
import { AiPolicy } from "@/components/applications/ai-policy";
import { AnswersStep } from "@/components/applications/answers-step";
import { ApplicationSummary } from "@/components/applications/application-summary";
import { CutStep } from "@/components/applications/cut-step";
import { DecisionCard } from "@/components/applications/decision-card";
import { FactsStep } from "@/components/applications/facts-step";
import { ChoicesStep, PositionsGuide } from "@/components/applications/positions-step";
import { RolesStep } from "@/components/applications/roles-step";
import { VideoStep } from "@/components/applications/video-step";
import { Alert } from "@/components/kit/alert";
import { Panel } from "@/components/kit/panel";
import { SaveState, StatusTag, type SaveStateValue } from "@/components/kit/status-tag";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { applicationSteps, EMPTY_ANSWERS, validateForSubmit, type ApplicationAnswers, type SectionKey } from "@/src/lib/applications/answers";
import { createTypingRecorder } from "@/src/lib/applications/typing-log";
import { countdown, formatPacific } from "@/src/lib/applications/format";
import { canAnimate, useGlide } from "@/components/kit/motion";
import { SmoothHeight } from "@/components/public-entry/motion";
import { cn } from "@/src/lib/utils";
import type { MyApplicationView } from "@/src/server/applications/applicant";

const AUTOSAVE_MS = 1500;

export function ApplicationForm({ view }: { view: MyApplicationView }) {
  const { application, window: win } = view;
  const submitted = application?.status === "SUBMITTED";

  if (view.decision || submitted || !win.canEdit) {
    return <ReadOnlyApplication view={view} />;
  }
  return <EditableApplication view={view} />;
}

/** The round's intro (what the job is, how to apply): paragraphs side by side on wide screens, so it stays short. */
function About({ intro }: { intro: string }) {
  const paragraphs = intro.split(/\n\s*\n/).filter((text) => text.trim());
  return (
    <div className={cn("grid gap-x-10 gap-y-5", paragraphs.length > 1 && "md:grid-cols-2")}>
      {paragraphs.map((text, index) => (
        <p key={index} className="whitespace-pre-line text-[15px] leading-relaxed text-subtle">
          {text.trim()}
        </p>
      ))}
    </div>
  );
}

function Header({ view, status, description }: { view: MyApplicationView; status?: React.ReactNode; description?: React.ReactNode }) {
  const { round } = view;
  return (
    <PageHeader
      eyebrow={round.positionLabel === round.title ? undefined : round.positionLabel}
      status={
        <>
          {view.preview ? <StatusTag tone="review">Test copy (Mock)</StatusTag> : null}
          {status}
        </>
      }
      title={round.title}
      description={description}
    />
  );
}

function ReadOnlyApplication({ view }: { view: MyApplicationView }) {
  const router = useRouter();
  const { round, application, window: win } = view;
  const [busy, setBusy] = useState(false);
  const canUnsubmit = application?.status === "SUBMITTED" && round.allowUnsubmit && win.canEdit && !view.decision;

  async function unsubmit() {
    setBusy(true);
    try {
      await send(`/api/applications/rounds/${round.id}/mine`, "POST", { action: "unsubmit" });
      toast.success("Unsubmitted. Make your changes, then submit again before the deadline.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't unsubmit.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <Header
        view={view}
        status={
          application?.status === "SUBMITTED" ? (
            <StatusTag tone="success">Submitted</StatusTag>
          ) : (
            <StatusTag tone="muted">{win.opened ? "Closed" : "Opens soon"}</StatusTag>
          )
        }
      />
      {view.decision ? <DecisionCard title={round.title} decision={view.decision} /> : null}
      {view.interview && !view.decision ? (
        <Alert tone="info" title={`Your interview: ${view.interview.day}${view.interview.time ? `, ${view.interview.time}` : ""}`}>
          You&apos;re in interview slot {view.interview.number}. Please be on time, and let the executive producers know right away if you can&apos;t make it.
        </Alert>
      ) : null}
      {application?.status === "SUBMITTED" ? (
        <Alert
          tone="success"
          title={`Submitted ${application.submittedAt ? formatPacific(application.submittedAt) : ""}`}
          action={
            canUnsubmit ? (
              <Button size="sm" variant="outline" onClick={unsubmit} disabled={busy}>
                Unsubmit to edit
              </Button>
            ) : undefined
          }
        >
          {canUnsubmit
            ? `You can still unsubmit and make changes until ${formatPacific(win.deadline)}.`
            : "Your application is locked. Here's what you sent."}
        </Alert>
      ) : !win.opened ? (
        <Alert tone="info" title={win.opensAt ? `Opens ${formatPacific(win.opensAt)}` : "This application isn't open yet"}>
          You can start your application once it opens. It&apos;s due {formatPacific(win.deadline)}.
          {round.config.kind === "manager" ? " Read the positions below in the meantime." : ""}
        </Alert>
      ) : (
        <Alert tone="warning" title={`Applications closed ${formatPacific(win.deadline)}`}>
          {application ? "Your draft was not submitted." : "You didn't start this application."}
        </Alert>
      )}
      {/* How to apply, so it goes once the application is sent. */}
      {round.intro.trim() && application?.status !== "SUBMITTED" ? (
        <Panel title="About" titleAs="h2">
          <About intro={round.intro} />
        </Panel>
      ) : null}
      {application ? (
        <section className="rounded-xl bg-card p-4 md:p-6">
          <ApplicationSummary answers={application.answers} config={round.config} videoUrl={view.videoUrl} />
        </section>
      ) : null}
      {round.config.kind === "manager" && !view.decision ? (
        <section className="rounded-xl bg-card p-4 md:p-6">
          <PositionsGuide positions={round.config.positions} title={round.title} deadline={win.deadline} />
        </section>
      ) : null}
    </div>
  );
}

function EditableApplication({ view }: { view: MyApplicationView }) {
  const router = useRouter();
  const { round, window: win } = view;
  const config = round.config;
  const hasIntro = Boolean(round.intro.trim());
  // About comes first and has no number: it's something to read, not a section to fill in.
  const STEPS = useMemo(
    () => [...(hasIntro ? [{ key: "about" as const, label: "About" }] : []), ...applicationSteps(config.kind)],
    [config.kind, hasIntro]
  );
  const [answers, setAnswers] = useState<ApplicationAnswers>(view.application?.answers ?? EMPTY_ANSWERS);
  const [attested, setAttested] = useState(view.application?.attested ?? false);
  // First visit opens About; coming back to a draft opens its first section.
  const [step, setStep] = useState(hasIntro && view.application ? 1 : 0);
  const [saveState, setSaveState] = useState<SaveStateValue>(view.application ? "saved" : "idle");
  const [submitting, setSubmitting] = useState(false);
  const [left, setLeft] = useState(() => countdown(win.deadline));
  const [typing] = useState(() => createTypingRecorder());
  const dirty = useRef(false);
  const inFlight = useRef<Promise<void> | null>(null);
  const stepsRef = useGlide<HTMLElement>();
  const latest = useRef({ answers, attested });
  useEffect(() => {
    latest.current = { answers, attested };
  }, [answers, attested]);

  const flush = useCallback(async () => {
    if (inFlight.current) await inFlight.current;
    if (!dirty.current) return;
    dirty.current = false;
    setSaveState("saving");
    const batch = typing.pending();
    const run = send(`/api/applications/rounds/${round.id}/mine`, "PUT", { ...latest.current, typing: batch })
      .then(() => {
        typing.sent(batch);
        setSaveState(dirty.current ? "dirty" : "saved");
      })
      .catch((error: unknown) => {
        dirty.current = true;
        setSaveState("error");
        toast.error(error instanceof Error ? error.message : "Couldn't save your draft.", { id: "application-save" });
      })
      .finally(() => {
        inFlight.current = null;
      });
    inFlight.current = run;
    await run;
  }, [round.id, typing]);

  const markDirty = useCallback(() => {
    dirty.current = true;
    setSaveState("dirty");
  }, []);

  const patch = useCallback(
    (next: Partial<ApplicationAnswers>) => {
      setAnswers((prev) => ({ ...prev, ...next }));
      markDirty();
    },
    [markDirty]
  );

  useEffect(() => {
    if (!dirty.current) return;
    const timer = setTimeout(() => void flush(), AUTOSAVE_MS);
    return () => clearTimeout(timer);
  }, [answers, attested, flush]);

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (dirty.current) event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    const tick = setInterval(() => setLeft(countdown(win.deadline)), 30_000);
    return () => {
      window.removeEventListener("beforeunload", warn);
      clearInterval(tick);
    };
  }, [win.deadline]);

  const problems = useMemo(() => validateForSubmit(answers, config, attested), [answers, config, attested]);
  const problemsBySection = (section: SectionKey) => problems.filter((problem) => problem.section === section && problem.field !== "attested").length;

  function go(next: number) {
    void flush();
    setStep(next);
    window.scrollTo({ top: 0, behavior: canAnimate() ? "smooth" : "auto" });
  }

  async function submit() {
    setSubmitting(true);
    try {
      dirty.current = false;
      if (inFlight.current) await inFlight.current;
      const batch = typing.pending();
      await send(`/api/applications/rounds/${round.id}/mine`, "POST", { action: "submit", answers, attested, typing: batch });
      typing.sent(batch);
      toast.success("Application submitted.");
      router.refresh();
    } catch (error) {
      dirty.current = true;
      toast.error(error instanceof Error ? error.message : "Couldn't submit.");
    } finally {
      setSubmitting(false);
    }
  }

  const current = STEPS[step]!;
  // The server's signed link only plays the video saved when the page loaded, not one uploaded since.
  const savedVideoUrl = answers.video && answers.video.path === view.application?.answers.video?.path ? view.videoUrl : null;

  return (
    <div className="space-y-5" onBlur={() => void flush()}>
      {view.preview ? (
        <Alert tone="info" title="Student preview">
          {round.status === "DRAFT" ? "This round is a hidden draft; students can't see it yet. " : ""}
          This is exactly what students see. Anything you type saves as a test copy tagged Mock, which you can submit to try the reviewer side. Remove mocks deletes it.
        </Alert>
      ) : null}
      <Header
        view={view}
        status={
          <>
            <StatusTag tone="warning">Draft</StatusTag>
            <SaveState state={saveState} />
          </>
        }
        description={
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <span className="text-muted-foreground">
              Due <span className="font-medium text-foreground">{formatPacific(win.deadline)}</span>
            </span>
            {left ? <StatusTag tone={left.includes("day") ? "neutral" : "warning"}>{left}</StatusTag> : null}
          </span>
        }
      />

      <nav ref={stepsRef} aria-label="Application sections" className={cn(
          "glide grid grid-cols-2 gap-1 rounded-lg bg-fill p-1 [--glide-bg:var(--raised)]",
          hasIntro ? "lg:grid-cols-[repeat(6,auto)] sm:max-lg:grid-cols-3" : "sm:grid-cols-[repeat(5,auto)]"
        )}
      >
        {STEPS.map((item, index) => {
          const issues = item.key === "review" || item.key === "about" ? 0 : problemsBySection(item.key);
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => go(index)}
              aria-current={index === step ? "step" : undefined}
              data-on={index === step ? "" : undefined}
              className={cn(
                "flex min-h-11 items-center gap-2 rounded-md px-3 py-2 text-left text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                !hasIntro && "max-sm:last:col-span-2",
                index === step ? "text-foreground" : "text-subtle hover:text-foreground"
              )}
            >
              {item.key === "about" ? null : (
                <span className="text-[13px] font-normal text-muted-foreground">{hasIntro ? index : index + 1}</span>
              )}
              <span className="flex min-w-0 flex-1 flex-col gap-x-2 leading-tight sm:flex-row sm:items-center sm:justify-between">
                {item.label}
                {issues > 0 && index !== step ? <span className="shrink-0 text-[13px] font-normal text-muted-foreground">{issues} left</span> : null}
              </span>
            </button>
          );
        })}
      </nav>

      <Panel title={current.label} titleAs="h2">
        <SmoothHeight>
        <div key={current.key} className="route-enter">
        {current.key === "about" ? <About intro={round.intro} /> : null}
        {current.key === "choices" ? <ChoicesStep answers={answers} config={config} title={round.title} deadline={win.deadline} onChange={patch} /> : null}
        {current.key === "roles" ? (
          <RolesStep answers={answers} config={config} onChange={patch} onPickPositions={() => go(STEPS.findIndex((item) => item.key === "choices"))} />
        ) : null}
        {current.key === "facts" ? <FactsStep answers={answers} config={config} applicantName={view.applicantName} onChange={patch} /> : null}
        {current.key === "answers" ? (
          <AnswersStep
            answers={answers}
            config={config}
            typing={config.kind === "manager" ? undefined : typing}
            onBlockedPaste={() => {
              markDirty();
              void flush();
            }}
            onChange={patch}
          />
        ) : null}
        {current.key === "video" ? <VideoStep roundId={round.id} answers={answers} config={config} savedUrl={savedVideoUrl} onChange={patch} /> : null}
        {current.key === "cut" ? <CutStep roundId={round.id} hasRoughCut={round.hasRoughCut} answers={answers} config={config} onChange={patch} /> : null}
        {current.key === "review" ? (
          <div className="space-y-5">
            <ApplicationSummary answers={answers} config={config} videoUrl={savedVideoUrl} onEdit={(section) => go(STEPS.findIndex((item) => item.key === section))} />
            {problems.filter((problem) => problem.field !== "attested").length ? (
              <Alert tone="warning" title="Finish these before you submit">
                <ul className="list-disc space-y-0.5 pl-5">
                  {problems
                    .filter((problem) => problem.field !== "attested")
                    .map((problem, index) => (
                      <li key={index}>{problem.message}</li>
                    ))}
                </ul>
              </Alert>
            ) : null}
            <AiPolicy text={config.aiPolicy} />
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-border pt-4">
              <Checkbox
                checked={attested}
                onCheckedChange={(on) => {
                  setAttested(on);
                  markDirty();
                }}
              >
                {config.attestation}
              </Checkbox>
              <Button className="shrink-0" onClick={submit} disabled={submitting || problems.length > 0}>
                <Send aria-hidden />
                {submitting ? "Submitting…" : "Submit application"}
              </Button>
            </div>
          </div>
        ) : null}
        </div>
        </SmoothHeight>
      </Panel>

      <div className="flex items-center justify-between gap-2">
        <Button variant="outline" onClick={() => go(step - 1)} disabled={step === 0}>
          <ArrowLeft aria-hidden />
          Back
        </Button>
        {step < STEPS.length - 1 ? (
          <Button variant="outline" onClick={() => go(step + 1)}>
            Next: {STEPS[step + 1]!.label}
            <ArrowRight aria-hidden />
          </Button>
        ) : null}
      </div>
    </div>
  );
}
