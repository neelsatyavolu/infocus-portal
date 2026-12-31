import type { ReactNode } from "react";
import { Pencil } from "lucide-react";
import { AiDetectionTag } from "@/components/applications/ai-detection-tag";
import { TypingRecord, TypingTag } from "@/components/applications/typing-record";
import { Button } from "@/components/ui/button";
import { positionAnswerKey, type AiDetectionMap } from "@/src/lib/applications/ai-detection";
import { ANSWER_FIELDS, asksAvailability, chosenPositions, countWords, formatTimestamp, NO_SECOND_CHOICE, positionAnswer, type ApplicationAnswers, type SectionKey } from "@/src/lib/applications/answers";
import type { ApplicantConfig } from "@/src/lib/applications/config";
import type { TypingSummary } from "@/src/lib/applications/typing-summary";
import { formatVideoLength } from "@/src/lib/applications/video";

type Props = {
  answers: ApplicationAnswers;
  config: Pick<ApplicantConfig, "questions" | "roughCut" | "kind" | "positions">;
  /** Signed playback link for the applicant's video; without it the section lists the file only. */
  videoUrl?: string | null;
  /** Edit links per section (the applicant's Review & Submit step). */
  onEdit?: (section: SectionKey) => void;
  /** Clicking a note's timestamp seeks the player (reviewers and applicants). */
  onSeek?: (t: number) => void;
  /** Leave out the rough-cut notes (the print sheet shows only the summary). */
  hideNotes?: boolean;
  /** Leave out the whole rough-cut section (the reviewer page shows it in its own panel). */
  hideCut?: boolean;
  /** Reviewers only: Pangram AI-writing scores per answer key, shown as a tag on each answer. */
  aiDetection?: AiDetectionMap;
  /** Reviewers only: how each short answer was typed, by answer field. */
  typing?: TypingMap;
};

type TypingMap = Record<string, TypingSummary | null>;

const empty = <span className="text-muted-foreground">Not answered</span>;
const ENROLLING_LABEL: Record<Exclude<ApplicationAnswers["enrollingNextYear"], "">, string> = { yes: "Yes", maybe: "Maybe", no: "No" };

/** An application, read-only, in the order the applicant filled it in. */
export function ApplicationSummary({ answers, config, videoUrl = null, onEdit, onSeek, hideNotes = false, hideCut = false, aiDetection = {}, typing = {} }: Props) {
  if (config.kind === "manager") return <ManagerSummary answers={answers} config={config} onEdit={onEdit} aiDetection={aiDetection} />;
  return (
    <div className="space-y-6">
      <FactsSummary answers={answers} config={config} manager={false} onEdit={onEdit} />

      <ShortAnswers answers={answers} config={config} onEdit={onEdit} aiDetection={aiDetection} typing={typing} />

      <SummarySection title="Video" section="video" onEdit={onEdit}>
        {answers.video ? (
          <div className="space-y-2">
            {videoUrl ? (
              <video src={videoUrl} controls playsInline preload="metadata" className="aspect-video w-full rounded-lg bg-black print:hidden" />
            ) : null}
            <p className="text-sm text-muted-foreground">
              {answers.video.name || "Video"} · <span className="font-mono tabular-nums">{formatVideoLength(answers.video.seconds)}</span>
            </p>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Not uploaded</p>
        )}
      </SummarySection>

      {hideCut ? null : (
      <SummarySection title="Rough-cut feedback" section="cut" onEdit={onEdit}>
        <div className="space-y-5">
          {hideNotes ? null : (
            <div className="space-y-2">
              <p className="text-[13px] font-medium leading-tight text-muted-foreground">Notes ({answers.cutNotes.length})</p>
              {answers.cutNotes.length ? (
                <ol className="divide-y divide-border rounded-lg bg-well">
                  {answers.cutNotes.map((note) => (
                    <li key={note.id} className="flex gap-3 px-4 py-3 text-sm">
                      {onSeek ? (
                        <Button type="button" size="sm" variant="outline" className="shrink-0 font-mono tabular-nums" onClick={() => onSeek(note.t)}>
                          {formatTimestamp(note.t)}
                        </Button>
                      ) : (
                        <span className="w-12 shrink-0 pt-0.5 font-mono tabular-nums text-muted-foreground">{formatTimestamp(note.t)}</span>
                      )}
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-[13px] font-medium text-muted-foreground">{note.category || "No category"}</p>
                        <p className="whitespace-pre-line break-words">{note.text || empty}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-sm text-muted-foreground">No notes yet.</p>
              )}
            </div>
          )}
          <Prose label={config.roughCut.summaryPrompt} value={answers.cutSummary} max={config.roughCut.summaryMaxWords} detection={aiDetection.cutSummary} />
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-[auto_1fr]">
            <Item label="Air decision">{answers.airDecision || empty}</Item>
            <Item label="Why">{answers.airReason || empty}</Item>
          </dl>
        </div>
      </SummarySection>
      )}
    </div>
  );
}

type EditProp = { onEdit?: (section: SectionKey) => void };
type DetectionProp = { aiDetection: AiDetectionMap };

/** Manager rounds: choices, each chosen position's answers, facts, then the short answers. */
function ManagerSummary({ answers, config, onEdit, aiDetection }: { answers: ApplicationAnswers; config: Props["config"] } & EditProp & DetectionProp) {
  const title = (key: string) => config.positions.find((position) => position.key === key)?.title;
  const second = answers.secondChoice === NO_SECOND_CHOICE ? <span className="text-muted-foreground">No second choice</span> : title(answers.secondChoice) || empty;
  const positions = chosenPositions(answers, config);
  return (
    <div className="space-y-6">
      <SummarySection title="Positions" section="choices" onEdit={onEdit}>
        <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
          <Item label="First choice">{title(answers.firstChoice) || empty}</Item>
          <Item label="Second choice">{second}</Item>
        </dl>
      </SummarySection>
      <SummarySection title="Position questions" section="roles" onEdit={onEdit}>
        {positions.length ? (
          <div className="space-y-6">
            {positions.map((position) => (
              <div key={position.key} className="space-y-4">
                <p className="text-[13px] font-medium leading-tight text-muted-foreground">{position.title}</p>
                {position.questions.map((question, index) => (
                  <Prose key={index} label={question.prompt} value={positionAnswer(answers, position.key, index)} max={question.maxWords} detection={aiDetection[positionAnswerKey(position.key, index)]} />
                ))}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No positions picked yet.</p>
        )}
      </SummarySection>
      <FactsSummary answers={answers} config={config} manager onEdit={onEdit} />
      <ShortAnswers answers={answers} config={config} onEdit={onEdit} aiDetection={aiDetection} />
    </div>
  );
}

function FactsSummary({ answers, config, manager, onEdit }: { answers: ApplicationAnswers; config: Props["config"]; manager: boolean } & EditProp) {
  return (
    <SummarySection title={manager ? "About you" : "Quick facts"} section="facts" onEdit={onEdit}>
      <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
        <Item label={manager ? "Grade" : "Grade next year"}>{answers.grade || empty}</Item>
        <Item label={manager ? "Year in InFocus" : "Years in InFocus (full)"}>{answers.years || empty}</Item>
        <Item label="Current role">{answers.currentRole || empty}</Item>
        <Item label="Previous roles">{answers.pastRoles.join(", ") || <span className="text-muted-foreground">None</span>}</Item>
        {manager ? (
          asksAvailability(answers, config) ? <Item label="Usually free">{answers.availability.join(", ") || <span className="text-muted-foreground">None checked</span>}</Item> : null
        ) : (
          <Item label="Enrolling next year">{answers.enrollingNextYear ? ENROLLING_LABEL[answers.enrollingNextYear] : empty}</Item>
        )}
        {manager ? null : (
          <>
        <Item label="Weekly hours on other commitments">{answers.hours || empty}</Item>
        <Item label="Leadership outside InFocus">
          {answers.leadership.length ? (
            <ul className="space-y-0.5">
              {answers.leadership.map((row, index) => (
                <li key={index}>
                  {row.role} · {row.org}
                  {row.years ? <span className="text-muted-foreground"> ({row.years})</span> : null}
                </li>
              ))}
            </ul>
          ) : (
            <span className="text-muted-foreground">None listed</span>
          )}
        </Item>
        <Item label="Other commitments">{answers.commitments || empty}</Item>
        <Item label="Skills" wide>
          {[...answers.skills, ...answers.customSkills].join(", ") || empty}
        </Item>
          </>
        )}
      </dl>
    </SummarySection>
  );
}

function ShortAnswers({ answers, config, onEdit, aiDetection, typing = {} }: { answers: ApplicationAnswers; config: Props["config"]; typing?: TypingMap } & EditProp & DetectionProp) {
  return (
    <SummarySection title={config.questions.length > 1 ? "Short answers" : "Short answer"} section="answers" onEdit={onEdit}>
      <div className="space-y-5">
        {config.questions.map((question, index) => {
          const field = ANSWER_FIELDS[index]!;
          return <Prose key={index} label={question.prompt} value={answers[field]} max={question.maxWords} detection={aiDetection[field]} typing={typing[field]} />;
        })}
      </div>
    </SummarySection>
  );
}

function SummarySection({
  title,
  section,
  onEdit,
  children
}: {
  title: string;
  section: SectionKey;
  onEdit?: (section: SectionKey) => void;
  children: ReactNode;
}) {
  return (
    <section className="space-y-4 border-t border-border pt-6 first:border-t-0 first:pt-0 print:break-inside-avoid">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[17px] font-semibold">{title}</h3>
        {onEdit ? (
          <Button type="button" size="sm" variant="ghost" className="-mr-3" onClick={() => onEdit(section)}>
            <Pencil aria-hidden />
            Edit
          </Button>
        ) : null}
      </div>
      {children}
    </section>
  );
}

function Item({ label, wide = false, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={wide ? "sm:col-span-2" : undefined}>
      <dt className="text-[13px] font-medium leading-tight text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-sm">{children}</dd>
    </div>
  );
}

function Prose({ label, value, max, detection, typing }: { label: string; value: string; max: number; detection?: AiDetectionMap[string]; typing?: TypingSummary | null }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm font-medium">{label}</p>
        <span className="flex shrink-0 items-center gap-2">
          <TypingTag typing={typing} />
          <AiDetectionTag entry={detection} />
          <span className="text-[13px] text-muted-foreground">
            {countWords(value)} / {max}
          </span>
        </span>
      </div>
      <p className="max-w-[95ch] whitespace-pre-line break-words text-sm leading-relaxed">{value || empty}</p>
      <TypingRecord typing={typing} />
    </div>
  );
}
