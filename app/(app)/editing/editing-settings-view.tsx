"use client";

import { Panel } from "@/components/kit/panel";
import type { ShowEditorDeviceView, ShowEditorSettingsView } from "@/src/lib/show-editor";
import { IntroPicker } from "./show-edit-intros";
import { EditorSettingsForm, HouseRulesForm, type SettingsPatch } from "./show-edit-settings";
import type { EditAction } from "./use-show-edit";

/** The Settings view: how the editor runs, which intros it uses, and the house rules it follows. Forms remount after a save. */
export function EditingSettingsView({ settings, devices, busy, send }: {
  settings: ShowEditorSettingsView;
  devices: ShowEditorDeviceView[];
  busy: boolean;
  send: (body: EditAction, success?: string) => Promise<boolean>;
}) {
  const save = (patch: SettingsPatch) => send({ action: "settings", ...patch }, "Saved.");
  const version = settings.updatedAt ?? "default";
  return (
    <div className="grid items-start gap-4 @min-[55rem]:grid-cols-2">
      <Panel title="Editor settings" titleAs="h2" className="h-auto">
        <EditorSettingsForm key={version} settings={settings} busy={busy} onSave={save} />
      </Panel>
      <div className="min-w-0 space-y-4">
        <Panel title="Intros" titleAs="h2" className="h-auto">
          <IntroPicker settings={settings} devices={devices} busy={busy} onSave={save} />
        </Panel>
        <Panel title="House rules" titleAs="h2" className="h-auto">
          <HouseRulesForm key={version} settings={settings} busy={busy} onSave={save} />
        </Panel>
      </div>
    </div>
  );
}
