"use client";

import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { StatusTag } from "@/components/kit/status-tag";
import { DEFAULT_GRADING_POLICY } from "@/src/lib/policy/grading-policy";
import type { ProgramConfig } from "@/src/lib/program-config";
import {
  applyDraft,
  defaultText,
  draftFrom,
  draftKey,
  formatAmount,
  gradingLabel,
  groupErrors,
  hasErrors,
  livestreamMax,
  unitSuffix,
  validateDraft,
  weightsTotal,
  type GradingGroup,
  type NumberDraft
} from "./class-rules-form";
import { NumberInput, RuleGroup, RuleRow } from "./class-rules-ui";
import { useRuleDraft } from "./use-rule-draft";

/** Grade weights: the live total, green at 100%, Danger otherwise. */
function WeightsTotalRow({ draft, error }: { draft: NumberDraft; error: string | null }) {
  const total = weightsTotal(draft);
  const ok = total === 100;
  return (
    <RuleRow
      label="Total"
      description="Packages, participation and portfolio together."
      error={total !== null && !ok ? error ?? "Grade weights must add up to 100%." : null}
    >
      <span className="w-24 text-right font-mono text-sm tabular-nums text-foreground">{total === null ? "–" : `${total}%`}</span>
      <span className="w-20">
        {total === null ? null : ok ? (
          <StatusTag tone="success" icon={CheckCircle2} size="sm">
            Adds up
          </StatusTag>
        ) : (
          <StatusTag tone="danger" icon={AlertTriangle} size="sm">
            Not 100%
          </StatusTag>
        )}
      </span>
    </RuleRow>
  );
}

/** Livestream: what full credit comes to with the hours and points typed so far. */
function LivestreamMaxRow({ draft }: { draft: NumberDraft }) {
  const max = livestreamMax(draft);
  return (
    <RuleRow
      label="Full credit"
      description="Hours for full credit × points per hour. A student with fewer hours gets a share of it."
      defaultText={`2026–27: ${formatAmount(
        DEFAULT_GRADING_POLICY.livestream.requiredHours * DEFAULT_GRADING_POLICY.livestream.pointsPerHour,
        "points"
      )} a semester.`}
    >
      <span className="w-24 text-right font-mono text-sm tabular-nums text-foreground">{max === null ? "–" : max}</span>
      <span className="w-20 text-sm text-muted-foreground">points</span>
    </RuleRow>
  );
}

/**
 * One group of number rules from the grading policy (GRADING_GROUPS). Save sends the whole saved
 * grading policy with this group's values in place, so other groups keep their saved values.
 */
export function GradingRuleGroup({
  group,
  config,
  onSaved
}: {
  group: GradingGroup;
  config: ProgramConfig;
  onSaved: (next: ProgramConfig) => void;
}) {
  const { draft, update, dirty, saving, saveState, serverErrors, save } = useRuleDraft(
    draftFrom(config.grading, group),
    draftKey
  );
  const defaults = draftFrom(DEFAULT_GRADING_POLICY, group);
  const local = validateDraft(config.grading, draft, group);
  const remote = groupErrors(serverErrors, group);
  const errors = { fields: { ...remote.fields, ...local.fields }, group: local.group ?? remote.group };
  const fieldId = (path: string) => `rule-${path.replace(/\./g, "-")}`;

  return (
    <RuleGroup
      id={`rules-${group.id}`}
      title={group.title}
      description={group.description}
      saveState={saveState}
      dirty={dirty}
      invalid={hasErrors(local)}
      saving={saving}
      atDefault={draftKey(draft) === draftKey(defaults)}
      onReset={() => update(defaults)}
      onSave={() =>
        void save({ grading: applyDraft(config.grading, draft) }, onSaved, `${group.title} saved.`)
      }
    >
      {group.rules.map((rule) => {
        const id = fieldId(rule.path);
        const error = errors.fields[rule.path] ?? null;
        return (
          <RuleRow
            key={rule.path}
            htmlFor={id}
            label={gradingLabel(rule.path)}
            description={rule.description}
            defaultText={defaultText(rule)}
            error={error}
          >
            <NumberInput
              id={id}
              value={draft[rule.path] ?? ""}
              onChange={(value) => update({ ...draft, [rule.path]: value })}
              unit={unitSuffix(rule.unit)}
              integer={rule.integer}
              invalid={Boolean(error)}
            />
          </RuleRow>
        );
      })}
      {group.id === "weights" ? <WeightsTotalRow draft={draft} error={errors.group} /> : null}
      {group.id === "livestream" ? <LivestreamMaxRow draft={draft} /> : null}
    </RuleGroup>
  );
}
