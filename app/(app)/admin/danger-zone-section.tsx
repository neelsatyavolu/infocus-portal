"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SettingsPanel, SettingsRow, SettingsSection } from "@/components/settings-layout";
import { ResetAllDialog } from "./reset-all-dialog";
import { SemesterResetDialog, type Term } from "./semester-reset-dialog";

/** Admin → Danger zone: clear a finished semester's package cycles (super admin and adviser). */
export function DangerZoneSection({ onReset }: { onReset: () => Promise<void> }) {
  const [term, setTerm] = useState<Term | null>(null);
  const [resetAllOpen, setResetAllOpen] = useState(false);

  return (
    <SettingsSection id="danger-zone" title="Danger zone">
      <SettingsPanel>
        <SettingsRow
          title="Reset a semester"
          description="Ends a semester and starts the next one: semester 2's cycles appear only after semester 1 is reset. Clears the semester's rosters, A-roll/B-roll, Initial Cuts, grades, extensions and cycle dates. Each student's final grade is saved first (Grade Editor → S1 grades; semester 1's through January 13, semester 2's for 14 days; students see theirs on Home). Packages with a Final Cut stay on the publishing queue. Members and general producer notes stay. You pick what goes before you confirm. Semester 1 resets after its last turn-in day."
        >
          <div className="flex flex-wrap gap-2 max-sm:-ml-4 sm:-mr-4">
            <Button variant="destructive-quiet" onClick={() => setTerm(1)}>
              <Trash2 aria-hidden="true" />
              Reset S1…
            </Button>
            <Button variant="destructive-quiet" onClick={() => setTerm(2)}>
              <Trash2 aria-hidden="true" />
              Reset S2…
            </Button>
          </div>
        </SettingsRow>
        <SettingsRow
          title="Reset all"
          description="The end of the year, after semester 2. Deletes every member account except executive producers, super admins and advisers, and the year's packages, grades, shows, announcements, meetings and history. Unaired packages on the Publishing Queue, open application rounds, equipment inventory and settings stay. You pick what goes before you confirm."
        >
          <Button variant="destructive-quiet" className="max-sm:-ml-4 sm:-mr-4" onClick={() => setResetAllOpen(true)}>
            <Trash2 aria-hidden="true" />
            Reset all…
          </Button>
        </SettingsRow>
      </SettingsPanel>

      <ResetAllDialog open={resetAllOpen} onOpenChange={setResetAllOpen} onReset={onReset} />

      <SemesterResetDialog term={term} onClose={() => setTerm(null)} onReset={onReset} />
    </SettingsSection>
  );
}
