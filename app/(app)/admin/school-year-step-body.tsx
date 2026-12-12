"use client";

import type { ReactNode } from "react";
import { RefreshCw } from "lucide-react";
import { ErrorState } from "@/components/kit/empty-state";
import { Button } from "@/components/ui/button";
import { SettingsPanel, SettingsPanelHeader } from "@/components/settings-layout";
import type { ProgramConfig } from "@/src/lib/program-config";
import { cn } from "@/src/lib/utils";
import { HealthTag, ROW_ACTION_CLASS, RowsSkeleton } from "./admin-ui";
import type { Health } from "./admin-status";
import { CalendarDaysPanel } from "./calendar-days-panel";
import { ClassPeriodSetting } from "./class-period-setting";
import { GRADING_GROUPS } from "./class-rules-form";
import { SyncDetail } from "./configuration-section";
import { ContestsRuleGroup, InterviewDaysRuleGroup } from "./event-dates-rule-groups";
import { GradingRuleGroup } from "./grading-rule-group";
import { MeetingRuleGroup } from "./meeting-rule-group";
import { PackageCyclesPanel } from "./package-cycles-section";
import { SchoolYearsPanel } from "./school-years-panel";
import type { SchoolYearStepKey } from "./school-year-steps";
import { SpiritWeekRuleGroup } from "./spirit-week-rule-group";
import type { AdminConfiguration } from "./use-admin-configuration";
import type { CycleCounts } from "@/src/lib/cycle-counts";

export type SchoolYearStepProps = {
  cycleCounts: CycleCounts;
  onCycleCountsChange: (value: CycleCounts) => void;
  configuration: AdminConfiguration;
  calendarHealth: Health;
};

/** Grading boxes shown together on one step, by their GRADING_GROUPS id. */
const GRADING_STEP_GROUPS: Partial<Record<SchoolYearStepKey, readonly string[]>> = {
  "grade-weights": ["weights", "participation"],
  packages: ["packages", "late"],
  livestream: ["livestream", "portfolio"]
};

/** Holds a step until the school calendar and class rules have loaded (or shows why they didn't). */
function WithConfig({
  configuration,
  children
}: {
  configuration: AdminConfiguration;
  children: (config: ProgramConfig) => ReactNode;
}) {
  const { config, state, error, reload } = configuration;
  if (state === "error") {
    return (
      <SettingsPanel>
        <ErrorState title="Couldn't load the school year settings" message={error ?? undefined} onRetry={() => void reload()} />
      </SettingsPanel>
    );
  }
  if (!config) {
    return (
      <SettingsPanel>
        <RowsSkeleton />
      </SettingsPanel>
    );
  }
  return <>{children(config)}</>;
}

/** Paly's daily calendar check: how the last one went, with Sync now. */
function CalendarCheckPanel({ configuration, health }: { configuration: AdminConfiguration; health: Health }) {
  const { config, syncing, syncNow } = configuration;
  return (
    <SettingsPanel>
      <SettingsPanelHeader
        title="Paly's calendar check"
        status={<HealthTag health={health} srLabel="Paly's calendar check: " />}
        description={<SyncDetail status={config?.calendarSync ?? null} />}
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={ROW_ACTION_CLASS}
            disabled={syncing || !config}
            onClick={() => void syncNow()}
          >
            <RefreshCw aria-hidden="true" className={cn(syncing && "motion-safe:animate-spin")} />
            {syncing ? "Checking…" : "Sync now"}
          </Button>
        }
      />
    </SettingsPanel>
  );
}

/** The boxes for one guided step: the same components the full page shows, one to three at a time. */
export function SchoolYearStepBody({ step, ...props }: SchoolYearStepProps & { step: SchoolYearStepKey }) {
  const { configuration, calendarHealth } = props;
  const { setConfig, loadDays } = configuration;

  async function savedAndReloadDays(next: ProgramConfig) {
    setConfig(next);
    await loadDays();
  }

  if (step === "package-cycles") {
    return (
      <PackageCyclesPanel
        cycleCounts={props.cycleCounts}
        onCycleCountsChange={props.onCycleCountsChange}
      />
    );
  }

  if (step === "days-off") {
    return (
      <SettingsPanel>
        <CalendarDaysPanel
          days={configuration.days}
          loading={configuration.state === "loading"}
          onChanged={loadDays}
          onResync={() => configuration.syncNow(true)}
        />
      </SettingsPanel>
    );
  }

  return (
    <WithConfig configuration={configuration}>
      {(config) => {
        const groupIds = GRADING_STEP_GROUPS[step];
        if (groupIds) {
          return GRADING_GROUPS.filter((group) => groupIds.includes(group.id)).map((group) => (
            <GradingRuleGroup key={group.id} group={group} config={config} onSaved={setConfig} />
          ));
        }
        switch (step) {
          case "class-period":
            return (
              <>
                <CalendarCheckPanel configuration={configuration} health={calendarHealth} />
                <SettingsPanel>
                  <ClassPeriodSetting config={config} onSaved={savedAndReloadDays} />
                </SettingsPanel>
              </>
            );
          case "school-years":
            return (
              <SettingsPanel>
                <SchoolYearsPanel years={config.schoolYears} onSaved={savedAndReloadDays} />
              </SettingsPanel>
            );
          case "meeting":
            return <MeetingRuleGroup config={config} onSaved={setConfig} />;
          case "spirit-week":
            return <SpiritWeekRuleGroup config={config} onSaved={setConfig} />;
          case "events":
            return (
              <>
                <InterviewDaysRuleGroup config={config} onSaved={setConfig} />
                <ContestsRuleGroup config={config} onSaved={setConfig} />
              </>
            );
          default:
            return null;
        }
      }}
    </WithConfig>
  );
}
