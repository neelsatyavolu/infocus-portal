import type { Lint, Linter, LintKind, Suggestion } from "harper.js";

/**
 * The spelling and grammar checker for the producer short answers: Harper, a rule-based checker that
 * runs in the browser (a Web Worker). No AI, and nothing the applicant writes leaves the page. The
 * dictionary is a separate file (about 8 MB compressed), so it loads only once a box is focused.
 */

/** Rewriting advice stays out: the checker fixes mistakes, the words stay the applicant's. */
const SKIPPED: LintKind[] = ["Enhancement", "Readability", "Redundancy", "Regionalism", "Style"];
const CLASS_WORDS = ["InFocus", "Paly", "PAUSD"];
const MAX_SUGGESTIONS = 3;

export type WritingFix = { label: string; apply: () => Promise<string> };
export type WritingIssue = { key: string; text: string; message: string; fixes: WritingFix[] };

let loading: Promise<Linter> | null = null;

async function createLinter(): Promise<Linter> {
  const [{ WorkerLinter }, { slimBinary }] = await Promise.all([import("harper.js"), import("harper.js/slimBinary")]);
  const linter = new WorkerLinter({ binary: slimBinary });
  await linter.setup();
  await linter.importWords(CLASS_WORDS);
  return linter;
}

function loadLinter() {
  loading ??= createLinter().catch((error: unknown) => {
    // Let the next check try again.
    loading = null;
    throw error;
  });
  return loading;
}

function fixLabel(suggestion: Suggestion) {
  const text = suggestion.get_replacement_text();
  // SuggestionKind: 0 replace, 1 remove, 2 insert after.
  if (suggestion.kind() === 1 || !text) return "Remove";
  return suggestion.kind() === 2 ? `Add “${text}”` : text;
}

export function toIssues(linter: Pick<Linter, "applySuggestion">, text: string, lints: Lint[]): WritingIssue[] {
  return lints
    .filter((lint) => !SKIPPED.includes(lint.lint_kind() as LintKind))
    .map((lint) => {
      const problem = lint.get_problem_text();
      const labelled = lint.suggestions().map((suggestion) => ({ label: fixLabel(suggestion), suggestion }));
      return {
        key: `${lint.lint_kind()}:${problem}:${lint.span().start}`,
        text: problem.trim() || "Spacing",
        message: lint.lint_kind() === "Spelling" ? "Check the spelling." : lint.message().replace(/`([^`]*)`/g, "“$1”"),
        fixes: labelled
          .filter((item, index) => labelled.findIndex((other) => other.label === item.label) === index)
          .slice(0, MAX_SUGGESTIONS)
          .map(({ label, suggestion }) => ({ label, apply: () => linter.applySuggestion(text, lint, suggestion) }))
      };
    });
}

export async function checkWriting(text: string): Promise<WritingIssue[]> {
  if (!text.trim()) return [];
  const linter = await loadLinter();
  return toIssues(linter, text, await linter.lint(text, { language: "plaintext" }));
}
