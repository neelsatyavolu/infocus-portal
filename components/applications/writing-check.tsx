"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { checkWriting, type WritingIssue } from "@/src/lib/applications/writing-check";

const CHECK_DELAY_MS = 700;
const MAX_SHOWN = 5;

type Result = { text: string; issues: WritingIssue[] } | { text: string; failed: true };

/** Spelling and grammar notes under a short answer, updated shortly after the applicant stops typing. */
export function WritingCheck({ text, onFix }: { text: string; onFix: (next: string) => void }) {
  const [result, setResult] = useState<Result | null>(null);
  const [ignored, setIgnored] = useState<string[]>([]);

  useEffect(() => {
    let stale = false;
    const timer = setTimeout(() => {
      checkWriting(text)
        .then((issues) => {
          if (!stale) setResult({ text, issues });
        })
        .catch((error: unknown) => {
          console.error("[applications] writing check failed", error);
          if (!stale) setResult({ text, failed: true });
        });
    }, CHECK_DELAY_MS);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [text]);

  if (!text.trim()) return null;
  if (!result) return <p className="text-[13px] text-muted-foreground">Checking spelling and grammar…</p>;
  if ("failed" in result) return <p className="text-[13px] text-muted-foreground">The spelling and grammar check couldn&apos;t load. Your answer still saves.</p>;

  const issues = result.issues.filter((issue) => !ignored.includes(issue.text));
  // Fixes were worked out on the checked text, so they wait while newer text is being checked.
  const current = result.text === text;
  return (
    <div className="space-y-2">
      <p aria-live="polite" className="text-[13px] text-muted-foreground">
        {issues.length ? `Spelling and grammar: ${issues.length} to check` : "Spelling and grammar: nothing to fix"}
      </p>
      {issues.length ? (
        <ul className="divide-y divide-border rounded-lg bg-well">
          {issues.slice(0, MAX_SHOWN).map((issue) => (
            <li key={issue.key} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2.5">
              <p className="min-w-0 text-sm">
                <span className="font-medium">{issue.text}</span> <span className="text-muted-foreground">{issue.message}</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {issue.fixes.map((fix) => (
                  <Button key={fix.label} type="button" size="sm" variant="outline" disabled={!current} onClick={() => void fix.apply().then(onFix)}>
                    {fix.label}
                  </Button>
                ))}
                <Button type="button" size="sm" variant="ghost" onClick={() => setIgnored((prev) => [...prev, issue.text])}>
                  Ignore
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
