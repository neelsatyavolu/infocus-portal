"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { errorMessage, send } from "@/components/applications/api";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { ApplicationKind } from "@/src/lib/applications/config";
import { ROUND_TEMPLATES } from "@/src/lib/applications/templates";

/** Asks which application to start, creates it as a hidden draft (titled and dated for today) and opens its settings. */
export function CreateRoundButton() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function create(kind: ApplicationKind) {
    setBusy(true);
    try {
      const { id } = await send<{ id: string }>("/api/applications/rounds", "POST", { kind });
      router.push(`/applications/manage/${id}/settings` as never);
    } catch (error) {
      toast.error(errorMessage(error));
      setBusy(false);
    }
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus aria-hidden />
        New round
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New round</DialogTitle>
            <DialogDescription>It starts as a hidden draft with this year&apos;s dates. Change anything in Settings before you publish.</DialogDescription>
          </DialogHeader>
          <ul className="min-w-0 divide-y divide-border rounded-md border border-border">
            {ROUND_TEMPLATES.map((template) => (
              <li key={template.kind}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void create(template.kind)}
                  className="flex w-full flex-col gap-0.5 px-3 py-3 text-left transition-colors hover:bg-[var(--ink-3)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:opacity-50"
                >
                  <span className="text-sm font-medium">{template.label}</span>
                  <span className="text-[13px] leading-snug text-muted-foreground">{template.description}</span>
                </button>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
    </>
  );
}
