"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Skeleton } from "@/components/kit/skeleton";
import { Switch } from "@/components/ui/switch";
import { SettingsCell } from "@/components/settings-layout";

type Setting = { on: boolean; canEdit: boolean };

/**
 * Admin → Package Cycles: Skip Stage 2. While on, Stage 1 approval sends a package straight to
 * the executives, and turning it on moves packages waiting on the adviser to Stage 3.
 * Only a super admin can flip it.
 */
export function SkipStage2Setting() {
  const [setting, setSetting] = useState<Setting | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void (async () => {
      try {
        const response = await fetch("/api/platform/skip-stage-2", { cache: "no-store" });
        const body = (await response.json()) as { data?: Setting };
        if (response.ok && body.data) setSetting(body.data);
        else setFailed(true);
      } catch {
        setFailed(true);
      }
    })();
  }, []);

  async function save(on: boolean) {
    setSaving(true);
    try {
      const response = await fetch("/api/platform/skip-stage-2", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ on })
      });
      const body = (await response.json().catch(() => ({}))) as {
        data?: { on: boolean; moved: number };
        error?: { message?: string };
      };
      if (!response.ok || !body.data) throw new Error(body.error?.message ?? "Could not save Skip Stage 2.");
      const { moved } = body.data;
      setSetting((current) => (current ? { ...current, on: body.data!.on } : current));
      toast.success(
        on
          ? `Stage 2 is skipped.${moved ? ` ${moved} package${moved === 1 ? "" : "s"} moved to Stage 3.` : ""}`
          : "Stage 2 is back on. New Stage 1 approvals go to the adviser."
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save Skip Stage 2.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <SettingsCell
      title="Skip Stage 2"
      description="While on, packages approved at Stage 1 go straight to Stage 3. Turning it on moves packages waiting on the adviser to Stage 3. Super admin only."
      htmlFor={setting ? "skip-stage-2" : undefined}
    >
      {setting ? (
        <span className="flex h-field items-center">
          <Switch
            id="skip-stage-2"
            checked={setting.on}
            onCheckedChange={(on) => void save(on)}
            disabled={!setting.canEdit || saving}
          />
        </span>
      ) : failed ? (
        <p className="flex min-h-9 items-center text-[13px] text-danger">Couldn&apos;t load Skip Stage 2.</p>
      ) : (
        <Skeleton className="my-2.5 h-5 w-9 rounded-full" />
      )}
    </SettingsCell>
  );
}
