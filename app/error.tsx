"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useTransition } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { applyThemePreference, readThemePreferenceFromCookieHeader } from "@/src/lib/theme";

/** Crashes outside the Portal shell (sign-in, public pages) still get a way back. */
export default function RootError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();
  const [retrying, startRetry] = useTransition();

  useEffect(() => {
    console.error("Page crashed", error);
  }, [error]);

  // A crash on the server skips the layout's theme script, so the page would stay dark.
  useEffect(() => {
    applyThemePreference(readThemePreferenceFromCookieHeader(document.cookie));
  }, []);

  // reset() alone renders a failed server page again from the same result.
  function retry() {
    startRetry(() => {
      router.refresh();
      reset();
    });
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-background px-6">
      <section role="alert" className="w-full max-w-lg space-y-4 rounded-xl bg-card p-6 md:p-8">
        <div className="space-y-2">
          <h1 className="text-xl font-semibold text-foreground">This page didn&rsquo;t load</h1>
          <p className="text-sm text-muted-foreground">
            Try again. If it keeps happening, {error.digest ? "send the reference below to a producer." : "tell a producer."}
          </p>
          {error.digest ? (
            <p className="break-words font-mono-broadcast text-[13px] text-muted-foreground">Ref {error.digest}</p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2 pt-1">
          <Button onClick={retry} disabled={retrying}>
            {retrying ? "Retrying…" : "Try again"}
          </Button>
          <Link href="/" className={buttonVariants({ variant: "outline" })}>
            Back home
          </Link>
        </div>
      </section>
    </main>
  );
}
