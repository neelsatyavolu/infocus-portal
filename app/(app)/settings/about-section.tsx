import { AboutPortalText } from "@/components/about-portal";
import { SettingsPanel, SettingsPanelBody, SettingsSection } from "@/components/settings-layout";

const LINK = "text-foreground underline decoration-muted-foreground underline-offset-4 hover:decoration-current";

/** Settings → About: who built the Portal, how, and how to contribute. */
export function AboutSection() {
  return (
    <SettingsSection id="about" title="About">
      <SettingsPanel>
        <SettingsPanelBody className="grid gap-x-10 gap-y-4 text-sm leading-relaxed text-subtle @3xl:grid-cols-2 md:py-6">
          <AboutPortalText linkClassName={LINK} />
        </SettingsPanelBody>
      </SettingsPanel>
    </SettingsSection>
  );
}
