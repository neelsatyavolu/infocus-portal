"use client";

import { useRememberedState } from "@/components/kit/remembered-state";
import { SegmentedControl } from "@/components/kit/segmented-control";
import type { Health } from "./admin-status";
import { ClassRulesSection } from "./class-rules-section";
import { ConfigurationSection } from "./configuration-section";
import { PackageCyclesSection } from "./package-cycles-section";
import { SchoolYearGuide, type ScrollTarget } from "./school-year-guide";
import type { AdminConfiguration } from "./use-admin-configuration";

type Layout = "guided" | "all";

const LAYOUT_STORAGE_KEY = "admin:school-year:layout:v1";
const LAYOUT_OPTIONS = [
  { value: "guided" as const, label: "Step by step" },
  { value: "all" as const, label: "All settings" }
];

function isLayout(value: unknown): value is Layout {
  return value === "guided" || value === "all";
}

/**
 * Admin → School year: package cycles, the school calendar (Paly's calendar check, school years,
 * days off), then the class rules (grading, Producer Meeting, events). Step by step (the default)
 * shows a few boxes at a time with an explanation; All settings shows the whole page at once.
 */
export function SchoolYearView({
  cyclesPerSemester,
  onCyclesPerSemesterChange,
  configuration,
  calendarHealth,
  scrollTarget
}: {
  cyclesPerSemester: number;
  onCyclesPerSemesterChange: (value: number) => void;
  configuration: AdminConfiguration;
  calendarHealth: Health;
  scrollTarget: ScrollTarget | null;
}) {
  const [layout, setLayout] = useRememberedState<Layout>(LAYOUT_STORAGE_KEY, "guided", isLayout);
  const stepProps = { cyclesPerSemester, onCyclesPerSemesterChange, configuration, calendarHealth };

  return (
    <div id="school-year" className="scroll-mt-24 space-y-6">
      <div className="flex justify-end">
        <SegmentedControl
          ariaLabel="How to show the school year settings"
          size="sm"
          value={layout}
          options={LAYOUT_OPTIONS}
          onChange={setLayout}
        />
      </div>
      {layout === "guided" ? (
        <SchoolYearGuide scrollTarget={scrollTarget} {...stepProps} />
      ) : (
        <>
          <PackageCyclesSection cyclesPerSemester={cyclesPerSemester} onCyclesPerSemesterChange={onCyclesPerSemesterChange} />
          <ConfigurationSection configuration={configuration} calendarHealth={calendarHealth} />
          <ClassRulesSection configuration={configuration} />
        </>
      )}
    </div>
  );
}
