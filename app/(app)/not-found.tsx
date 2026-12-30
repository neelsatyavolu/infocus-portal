import Link from "next/link";
import { FileQuestion } from "lucide-react";
import { EmptyState } from "@/components/kit/empty-state";
import { Panel } from "@/components/kit/panel";
import { buttonVariants } from "@/components/ui/button";

/** notFound() inside the Portal renders here, inside the shell, so the sidebar stays. */
export default function PortalNotFound() {
  return (
    <Panel padding="none" className="mx-auto mt-6 h-auto max-w-2xl sm:mt-12">
      <EmptyState
        size="page"
        align="start"
        icon={FileQuestion}
        title={
          <span role="heading" aria-level={1}>
            Page not found
          </span>
        }
        description="The resource could not be located or you may not have access."
        className="p-4 py-4 md:p-6 md:py-6"
        action={
          <Link href="/dashboard" className={buttonVariants()}>
            Back to Home
          </Link>
        }
      />
    </Panel>
  );
}
