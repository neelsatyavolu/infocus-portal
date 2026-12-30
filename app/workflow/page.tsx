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

        <ol className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {workflow.map((step) => (
            <li key={step.step} className="rounded-xl bg-card p-4 md:p-6">
              <span className="text-sm font-medium text-muted-foreground">Step {step.step}</span>
              <h2 className="mt-1 text-xl font-semibold">{step.title}</h2>
              <p className="mt-2 text-[15px] leading-relaxed text-subtle">{step.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </MarketingPage>
  );
}
