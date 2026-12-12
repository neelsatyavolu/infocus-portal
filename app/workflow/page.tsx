import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { MarketingPage } from "@/components/public-marketing/marketing-page";
import { buttonVariants } from "@/components/ui/button";

const workflow = [
  {
    step: 1,
    title: "Upload",
    body: "Upload package videos from the browser and watch the upload speed and progress."
  },
  {
    step: 2,
    title: "Review",
    body: "Teammates and guests comment at exact timestamps and reply in threads."
  },
  {
    step: 3,
    title: "Revise",
    body: "Upload a new version of the same video. Comments on earlier versions stay linked and searchable."
  },
  {
    step: 4,
    title: "Approve",
    body: "Move each version through review statuses, with a record of every step up to final sign-off."
  }
];

export const metadata: Metadata = { title: "Workflow" };

export default function WorkflowPage() {
  return (
    <MarketingPage active="workflow">
      <div className="space-y-6">
        <PageHeader
          eyebrow="Workflow"
          title="From first cut to final"
          description="The same steps for every package, for class members and outside reviewers."
          actions={
            <>
              <Link href="/security" className={buttonVariants({ variant: "outline" })}>
                View security
              </Link>
              <Link href="/dashboard" className={buttonVariants()}>
                Start reviewing
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </>
          }
        />

        <ol className="divide-y divide-border border border-border bg-card px-5 md:px-8">
          {workflow.map((step) => (
            <li key={step.step} className="grid grid-cols-[2rem_minmax(0,1fr)] items-baseline gap-x-4 gap-y-2 py-6 md:grid-cols-[3rem_12rem_minmax(0,1fr)]">
              <span className="font-mono-broadcast text-base tabular-nums text-brand-green">{String(step.step).padStart(2, "0")}</span>
              <h2 className="text-xl font-semibold tracking-tight">{step.title}</h2>
              <p className="max-w-[64ch] text-[15px] leading-relaxed text-[var(--ink-text)] max-md:col-start-2">{step.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </MarketingPage>
  );
}
