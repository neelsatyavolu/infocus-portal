"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import type { SaveStateValue } from "@/components/kit/status-tag";
import type { PolicyFieldError } from "@/src/lib/policy/policy-errors";
import type { ProgramConfig } from "@/src/lib/program-config";

/** How long "Saved" stays in a group's header after a save. */
const SAVED_MS = 4000;

type SaveResult = { config: ProgramConfig } | { message: string; fields: PolicyFieldError[] };

/** PATCH one class-rules group ({ grading }, { meetings } or { events }). Never throws. */
async function patchClassRules(body: Record<string, unknown>): Promise<SaveResult> {
  try {
    const response = await fetch("/api/platform/program-config", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    const payload = (await response.json().catch(() => null)) as {
      data?: ProgramConfig;
      error?: { message?: string; details?: { fields?: PolicyFieldError[] } };
    } | null;
    if (response.ok && payload?.data) return { config: payload.data };
    return {
      message: payload?.error?.message ?? "Couldn't save. Try again.",
      fields: payload?.error?.details?.fields ?? []
    };
  } catch {
    return { message: "Couldn't reach the Portal. Check your connection and try again.", fields: [] };
  }
}

/**
 * One class-rules group's draft: edits stay local until Save. When the saved values change (this
 * group saved, or the config reloaded), the draft resets to them. `keyOf` turns a draft into a
 * comparable string, so "unsaved" means the values differ, not the object.
 */
export function useRuleDraft<D>(saved: D, keyOf: (draft: D) => string) {
  const [draft, setDraft] = useState<D>(saved);
  const [base, setBase] = useState(() => keyOf(saved));
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [serverErrors, setServerErrors] = useState<PolicyFieldError[]>([]);

  const savedKey = keyOf(saved);
  if (savedKey !== base) {
    setBase(savedKey);
    setDraft(saved);
  }

  useEffect(() => {
    if (state !== "saved") return;
    const timer = window.setTimeout(() => setState("idle"), SAVED_MS);
    return () => window.clearTimeout(timer);
  }, [state]);

  const dirty = keyOf(draft) !== savedKey;

  function update(next: D) {
    setDraft(next);
    setServerErrors([]);
    if (state !== "saving") setState("idle");
  }

  async function save(body: Record<string, unknown>, onSaved: (config: ProgramConfig) => void, success: string) {
    setState("saving");
    const result = await patchClassRules(body);
    if ("config" in result) {
      onSaved(result.config);
      setServerErrors([]);
      setState("saved");
      toast.success(success);
      return;
    }
    setServerErrors(result.fields);
    setState("error");
    toast.error(result.message);
  }

  const saveState: SaveStateValue = state === "idle" && dirty ? "dirty" : state;
  return { draft, update, dirty, saving: state === "saving", saveState, serverErrors, save };
}
