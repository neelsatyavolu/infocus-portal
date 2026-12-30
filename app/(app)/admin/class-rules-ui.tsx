"use client";

import type { ReactNode } from "react";
import { RotateCcw } from "lucide-react";
import { InlineError } from "@/components/kit/alert";
import { SaveState, type SaveStateValue } from "@/components/kit/status-tag";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SettingsPanel, SettingsPanelHeader } from "@/components/settings-layout";
import { cn } from "@/src/lib/utils";

/** Same hairline-row padding as every Admin panel. */
export const RULE_ROW_PAD = "px-4 py-4 md:px-6";

/**
 * One class-rules group: header (title, save state, what the group controls), its rows, and a
 * footer with "Reset to 2026–27 defaults" (fills the form; Save keeps it) and Save. Save is off
 * until something changed and every field is valid; the fields say what is wrong.
 */
export function RuleGroup({
  id,
  title,
  description,
  saveState,
  dirty,
  invalid,
  saving,
  atDefault,
  onReset,
  onSave,
  children
}: {
  id: string;
  title: string;
  description: ReactNode;
  saveState: SaveStateValue;
  dirty: boolean;
  invalid: boolean;
  saving: boolean;
  atDefault: boolean;
  onReset: () => void;
  onSave: () => void;
  children: ReactNode;
}) {
  return (
    <SettingsPanel>
      <div id={id} className="scroll-mt-24">
        <SettingsPanelHeader title={title} titleId={`${id}-title`} status={<SaveState state={saveState} />} description={description} />
      </div>
      {children}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 md:px-6">
        <Button type="button" variant="ghost" disabled={atDefault || saving} onClick={onReset} className="sm:-ml-4 max-sm:w-full">
          <RotateCcw aria-hidden="true" />
          Reset to 2026–27 defaults
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={!dirty || invalid || saving}
          onClick={onSave}
          className="max-sm:w-full"
        >
          {saving ? "Saving…" : `Save ${title.toLowerCase()}`}
        </Button>
      </div>
    </SettingsPanel>
  );
}

/**
 * One rule: name, what it controls and its 2026–27 default on the left; the control on the right
 * (stacked on phones) with its error under it.
 */
export function RuleRow({
  htmlFor,
  label,
  description,
  defaultText,
  error,
  children
}: {
  htmlFor?: string;
  label: ReactNode;
  description: ReactNode;
  defaultText?: ReactNode;
  error?: string | null;
  children: ReactNode;
}) {
  return (
    <div className={cn(RULE_ROW_PAD, "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6")}>
      <div className="min-w-0 sm:max-w-lg">
        {htmlFor ? (
          <label htmlFor={htmlFor} className="block text-sm font-medium text-foreground">
            {label}
          </label>
        ) : (
          <div className="text-sm font-medium text-foreground">{label}</div>
        )}
        <p className="mt-0.5 text-[13px] leading-snug text-muted-foreground">
          {description}
          {defaultText ? <span className="block">{defaultText}</span> : null}
        </p>
      </div>
      <div className="flex min-w-0 flex-col gap-1.5 sm:shrink-0 sm:items-end">
        <div className="flex flex-wrap items-center gap-2">{children}</div>
        {error ? (
          <InlineError id={htmlFor ? `${htmlFor}-error` : undefined} className="sm:max-w-72">
            {error}
          </InlineError>
        ) : null}
      </div>
    </div>
  );
}

/** A number box with its unit after it. The unit column has a fixed width so boxes line up row to row. */
export function NumberInput({
  id,
  value,
  onChange,
  unit,
  integer,
  invalid,
  label
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  unit: string;
  integer: boolean;
  invalid: boolean;
  /** Spoken name, for boxes without a visible <label>. */
  label?: string;
}) {
  return (
    <>
      <Input
        id={id}
        type="number"
        inputMode={integer ? "numeric" : "decimal"}
        step={integer ? 1 : "any"}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={label}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? `${id}-error` : undefined}
        className="w-24 text-right font-mono tabular-nums aria-[invalid=true]:border-danger"
      />
      <span className="w-20 text-sm text-muted-foreground">{unit}</span>
    </>
  );
}
