"use client";

import { ErrorState } from "@/components/kit/empty-state";
import { SettingsPanel, SettingsSection } from "@/components/settings-layout";
import { RowsSkeleton } from "./admin-ui";
import { GRADING_GROUPS } from "./class-rules-form";
import { ContestsRuleGroup, InterviewDaysRuleGroup } from "./event-dates-rule-groups";
import { GradingRuleGroup } from "./grading-rule-group";
import { MeetingRuleGroup } from "./meeting-rule-group";
import { SpiritWeekRuleGroup } from "./spirit-week-rule-group";
import type { AdminConfiguration } from "./use-admin-configuration";

/**
 * Admin → School year → Class rules (#class-rules): grading, the Producer Meeting and this year's
 * events, which used to be fixed in code. Each group saves on its own; every value starts at the
 * 2026–27 rule, and each group can go back to it.
 */
export function ClassRulesSection({ configuration }: { configuration: AdminConfiguration }) {
  const { config, setConfig, state, error, reload } = configuration;

  return (
    <SettingsSection
      id="class-rules"
      title="Class rules"
      description="How grades are counted, when the Producer Meeting runs and this year's events. Every value starts at the 2026–27 rule. Each group saves on its own, and changes apply to everyone right away."
    >
      {state === "error" ? (
        <SettingsPanel>
          <ErrorState title="Couldn't load the class rules" message={error ?? undefined} onRetry={() => void reload()} />
        </SettingsPanel>
      ) : !config ? (
        <SettingsPanel>
          <RowsSkeleton rows={5} />
        </SettingsPanel>
      ) : (
        <div className="space-y-4">
          {GRADING_GROUPS.map((group) => (
            <GradingRuleGroup key={group.id} group={group} config={config} onSaved={setConfig} />
          ))}
          <MeetingRuleGroup config={config} onSaved={setConfig} />
          <SpiritWeekRuleGroup config={config} onSaved={setConfig} />
          <InterviewDaysRuleGroup config={config} onSaved={setConfig} />
          <ContestsRuleGroup config={config} onSaved={setConfig} />
        </div>
      )}
    </SettingsSection>
  );
}
